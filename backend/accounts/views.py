from rest_framework.decorators import api_view, permission_classes
from django.contrib.auth.decorators import login_required
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework import status
from rest_framework.authtoken.models import Token
from django.contrib.auth.models import User
from django.contrib.auth import authenticate
from django.core.mail import send_mail
from django.conf import settings
from django.views.decorators.csrf import csrf_exempt
from .models import EmailOTP, Profile, Upload
from .serializers import (
    RegisterSerializer,
    VerifyOTPSerializer,
    LoginSerializer,
    ResendOTPSerializer,
    ProfileSerializer,
    UploadSerializer
)
from google.auth.transport import requests
from google.oauth2 import id_token
import os
import traceback
import uuid
from datetime import datetime
from django.core.files.storage import default_storage
from django.core.files.base import ContentFile
from django.http import HttpResponse
from .analytics import analyze_dataset, generate_pdf_report


@api_view(['GET'])
@permission_classes([AllowAny])
def health_check(request):
    """Lightweight health check endpoint for UptimeRobot / Render."""
    return Response({'status': 'ok', 'service': 'chemizer-backend'}, status=status.HTTP_200_OK)


def send_otp_email(email, otp):
    """Send OTP via email"""
    try:
        subject = 'Verify Your Email - Chemizer Analytics'
        message = f'''Your OTP verification code is: {otp}

This code will expire in 10 minutes.

If you did not request this, please ignore this email.

Best regards,
Chemizer Analytics Team'''
        
        send_mail(
            subject,
            message,
            settings.DEFAULT_FROM_EMAIL,
            [email],
            fail_silently=False,
        )
        print(f"OTP email sent successfully to {email}")
        return True
    except Exception as e:
        print(f"Email error: {e}")
        return False


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def upload_history(request):
    """Get all uploads for the authenticated user"""
    print("=" * 50)
    print(f"📜 UPLOAD HISTORY - User: {request.user.username}")
    print("=" * 50)
    
    try:
        uploads = Upload.objects.filter(user=request.user).order_by('-upload_date')
        
        upload_list = []
        for upload in uploads:
            upload_list.append({
                'id': upload.id,
                'upload_id': str(upload.upload_id),
                'filename': upload.filename,
                'upload_date': upload.upload_date.isoformat(),
                'upload_date_formatted': upload.upload_date.strftime('%b %d, %Y'),
                'rows': upload.rows or 0,
                'file_size': upload.file_size or 0,
                'status': upload.status,
            })
        
        print(f"✅ Found {len(upload_list)} uploads for {request.user.username}")
        
        return Response({
            'uploads': upload_list
        }, status=status.HTTP_200_OK)
        
    except Exception as e:
        print(f"❌ Error fetching upload history: {str(e)}")
        traceback.print_exc()
        return Response({
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def change_password(request):
    """Change user password"""
    try:
        current_password = request.data.get('current_password')
        new_password = request.data.get('new_password')
        
        if not current_password or not new_password:
            return Response(
                {"error": "Both current and new password are required"},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        user = request.user
        if not user.check_password(current_password):
            return Response(
                {"error": "Current password is incorrect"},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        if len(new_password) < 8:
            return Response(
                {"error": "New password must be at least 8 characters"},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        user.set_password(new_password)
        user.save()
        
        return Response(
            {"message": "Password changed successfully"},
            status=status.HTTP_200_OK
        )
        
    except Exception as e:
        return Response(
            {"error": str(e)},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@csrf_exempt
@api_view(['POST'])
@permission_classes([AllowAny])
def register(request):
    """Register new user and send OTP"""
    print("=" * 50)
    print(f"Registration attempt - Received data: {request.data}")
    print(f"Content-Type: {request.content_type}")
    print(f"Request method: {request.method}")
    print("=" * 50)
    
    serializer = RegisterSerializer(data=request.data)
    if serializer.is_valid():
        try:
            print(f"Validated data: {serializer.validated_data}")
            
            user = User.objects.create_user(
                username=serializer.validated_data['username'],
                email=serializer.validated_data['email'],
                password=serializer.validated_data['password'],
                is_active=False
            )
            print(f"User created: {user.username}")
            
            Profile.objects.create(
                user=user,
                full_name=serializer.validated_data.get('full_name', ''),
                date_of_birth=serializer.validated_data.get('date_of_birth'),
                gender=serializer.validated_data.get('gender')
            )
            print(f"Profile created for user: {user.username}")
            
            otp_obj = EmailOTP.objects.create(
                email=user.email,
                user=user
            )
            otp_code = otp_obj.generate_otp()
            print(f"OTP generated: {otp_code}")
            
            if send_otp_email(user.email, otp_code):
                payload = {
                    'message': 'Registration successful! OTP sent to your email.',
                    'email': user.email,
                    'requires_otp': True,
                }
                if settings.DEBUG and not settings.EMAIL_HOST_USER:
                    payload['dev_otp'] = otp_code
                return Response(payload, status=status.HTTP_201_CREATED)
            else:
                user.delete()
                return Response({
                    'error': 'Failed to send OTP email. Please check your email settings.'
                }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        except Exception as e:
            print(f"Registration error: {str(e)}")
            traceback.print_exc()
            return Response({
                'error': f'Registration failed: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    print(f"Validation failed - Serializer errors: {serializer.errors}")
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@csrf_exempt
@api_view(['POST'])
@permission_classes([AllowAny])
def login_view(request):
    """Login and send OTP"""
    print("=" * 50)
    print(f"Login attempt - Received data: {request.data}")
    print("=" * 50)
    
    serializer = LoginSerializer(data=request.data)
    if serializer.is_valid():
        user = authenticate(
            username=serializer.validated_data['username'],
            password=serializer.validated_data['password']
        )
        
        if user is None:
            print(f"Authentication failed for username: {serializer.validated_data['username']}")
            return Response({
                'error': 'Invalid username or password'
            }, status=status.HTTP_401_UNAUTHORIZED)
        
        print(f"User authenticated: {user.username}")
        
        EmailOTP.objects.filter(user=user, verified=False).delete()
        
        otp_obj = EmailOTP.objects.create(
            email=user.email,
            user=user
        )
        otp_code = otp_obj.generate_otp()
        print(f"Login OTP generated: {otp_code}")
        
        if send_otp_email(user.email, otp_code):
            payload = {
                'message': 'OTP sent to your email.',
                'email': user.email,
                'requires_otp': True,
            }
            if settings.DEBUG and not settings.EMAIL_HOST_USER:
                payload['dev_otp'] = otp_code
            return Response(payload, status=status.HTTP_200_OK)
        else:
            return Response({
                'error': 'Failed to send OTP email. Please try again.'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    print(f"Login validation failed - Errors: {serializer.errors}")
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@csrf_exempt
@api_view(['POST'])
@permission_classes([AllowAny])
def guest_login(request):
    """Create or resume a sandboxed guest session so users can explore without signing up."""
    try:
        guest_id = uuid.uuid4().hex[:8]
        username = f"guest_{guest_id}"
        email = f"{username}@guest.chemizer.local"
        user = User.objects.create_user(
            username=username,
            email=email,
            password=uuid.uuid4().hex,
            is_active=True,
        )
        Profile.objects.create(user=user, full_name="Guest Engineer")
        token, _ = Token.objects.get_or_create(user=user)
        return Response({
            'token': token.key,
            'user_id': user.id,
            'username': user.username,
            'email': user.email,
            'full_name': 'Guest Engineer',
            'is_guest': True,
            'message': 'Guest session started',
        }, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({'error': f'Failed to start guest session: {str(e)}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@csrf_exempt
@api_view(['POST'])
@permission_classes([AllowAny])
def verify_otp(request):
    """Verify OTP and log user in"""
    print("=" * 50)
    print(f"OTP verification - Received data: {request.data}")
    print("=" * 50)
    
    serializer = VerifyOTPSerializer(data=request.data)
    if serializer.is_valid():
        email = serializer.validated_data['email']
        otp_code = serializer.validated_data['otp']
        
        try:
            otp_obj = EmailOTP.objects.filter(
                email=email,
                otp=otp_code,
                verified=False
            ).latest('created_at')
            
            if not otp_obj.is_valid():
                print(f"OTP expired for email: {email}")
                return Response({
                    'error': 'OTP has expired. Please request a new one.'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            otp_obj.verified = True
            otp_obj.save()
            print(f"OTP verified for email: {email}")
            
            user = otp_obj.user
            if not user.is_active:
                user.is_active = True
                user.save()
                print(f"User activated: {user.username}")
            
            token, _ = Token.objects.get_or_create(user=user)
            
            profile, _ = Profile.objects.get_or_create(user=user)
            
            print(f"Login successful for user: {user.username}")
            return Response({
                'token': token.key,
                'user_id': user.id,
                'username': user.username,
                'email': user.email,
                'full_name': profile.full_name,
                'message': 'Login successful'
            }, status=status.HTTP_200_OK)
            
        except EmailOTP.DoesNotExist:
            print(f"Invalid OTP for email: {email}")
            return Response({
                'error': 'Invalid OTP code'
            }, status=status.HTTP_400_BAD_REQUEST)
    
    print(f"OTP verification validation failed - Errors: {serializer.errors}")
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@csrf_exempt
@api_view(['POST'])
@permission_classes([AllowAny])
def resend_otp(request):
    """Resend OTP to user email"""
    print("=" * 50)
    print(f"Resend OTP - Received data: {request.data}")
    print("=" * 50)
    
    serializer = ResendOTPSerializer(data=request.data)
    if serializer.is_valid():
        email = serializer.validated_data['email']
        
        try:
            user = User.objects.get(email=email)
            
            EmailOTP.objects.filter(user=user, verified=False).delete()
            
            otp_obj = EmailOTP.objects.create(
                email=email,
                user=user
            )
            otp_code = otp_obj.generate_otp()
            print(f"New OTP generated for {email}: {otp_code}")
            
            if send_otp_email(email, otp_code):
                payload = {'message': 'New OTP sent to your email.'}
                if settings.DEBUG and not settings.EMAIL_HOST_USER:
                    payload['dev_otp'] = otp_code
                return Response(payload, status=status.HTTP_200_OK)
            else:
                return Response({
                    'error': 'Failed to send OTP email.'
                }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
                
        except User.DoesNotExist:
            print(f"Email not found: {email}")
            return Response({
                'error': 'Email not found'
            }, status=status.HTTP_404_NOT_FOUND)
    
    print(f"Resend OTP validation failed - Errors: {serializer.errors}")
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_profile(request):
    """Get user profile"""
    profile, _ = Profile.objects.get_or_create(user=request.user)
    serializer = ProfileSerializer(profile)
    return Response(serializer.data)


@csrf_exempt
@api_view(['PUT'])
@permission_classes([IsAuthenticated])
def update_profile(request):
    """Update user profile"""
    profile, _ = Profile.objects.get_or_create(user=request.user)
    serializer = ProfileSerializer(profile, data=request.data, partial=True)
    if serializer.is_valid():
        serializer.save()
        return Response({
            'message': 'Profile updated successfully',
            'data': serializer.data
        })
    return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@csrf_exempt
@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def delete_account(request):
    """Delete user account"""
    username = request.user.username
    request.user.delete()
    print(f"Account deleted: {username}")
    return Response({
        'message': 'Account deleted successfully'
    }, status=status.HTTP_200_OK)


@csrf_exempt
@api_view(['POST'])
@permission_classes([AllowAny])
def google_login(request):
    """Handle Google OAuth login"""
    print("=" * 50)
    print(f"Google login attempt - Received data: {request.data}")
    print("=" * 50)
    
    try:
        token = request.data.get('token')
        
        if not token:
            return Response({
                'error': 'No token provided'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        client_id = os.getenv('GOOGLE_OAUTH_CLIENT_ID')
        
        if not client_id:
            print("Google OAuth not configured - missing GOOGLE_OAUTH_CLIENT_ID")
            return Response({
                'error': 'Google OAuth not configured'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
        try:
            idinfo = id_token.verify_oauth2_token(
                token, 
                requests.Request(), 
                client_id
            )
            
            email = idinfo.get('email')
            first_name = idinfo.get('given_name', '')
            last_name = idinfo.get('family_name', '')
            full_name = idinfo.get('name', f'{first_name} {last_name}')
            
            if not email:
                return Response({
                    'error': 'Email not provided by Google'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            print(f"Google token verified for email: {email}")
            
            user, created = User.objects.get_or_create(
                email=email,
                defaults={
                    'username': email.split('@')[0] + str(User.objects.filter(username__startswith=email.split('@')[0]).count()),
                    'first_name': first_name,
                    'last_name': last_name,
                    'is_active': True
                }
            )
            
            if created:
                print(f"New user created via Google: {user.username}")
            else:
                print(f"Existing user logged in via Google: {user.username}")
            
            profile, _ = Profile.objects.get_or_create(
                user=user,
                defaults={
                    'full_name': full_name
                }
            )
            
            auth_token, _ = Token.objects.get_or_create(user=user)
            
            return Response({
                'token': auth_token.key,
                'user_id': user.id,
                'username': user.username,
                'email': user.email,
                'full_name': profile.full_name,
                'is_new_user': created,
                'message': 'Login successful'
            }, status=status.HTTP_200_OK)
            
        except ValueError as e:
            print(f"Invalid Google token: {str(e)}")
            traceback.print_exc()
            return Response({
                'error': f'Invalid Google token: {str(e)}'
            }, status=status.HTTP_400_BAD_REQUEST)
            
    except Exception as e:
        print(f"Google authentication error: {str(e)}")
        traceback.print_exc()
        return Response({
            'error': f'Google authentication failed: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@csrf_exempt
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def upload_file(request):
    """Handle file upload and analysis"""
    print("=" * 50)
    print(f"📤 FILE UPLOAD - User: {request.user.username}")
    print(f"Files: {request.FILES}")
    print("=" * 50)
    
    if 'file' not in request.FILES:
        return Response({
            'error': 'No file provided'
        }, status=status.HTTP_400_BAD_REQUEST)
    
    uploaded_file = request.FILES['file']
    file_name = uploaded_file.name
    
    allowed_extensions = ['.csv', '.xlsx']
    file_ext = os.path.splitext(file_name)[1].lower()
    
    if file_ext not in allowed_extensions:
        return Response({
            'error': f'Invalid file type. Allowed: {", ".join(allowed_extensions)}'
        }, status=status.HTTP_400_BAD_REQUEST)
    
    try:
        upload_id = str(uuid.uuid4())
        file_bytes = uploaded_file.read()
        
        file_path = default_storage.save(
            f'uploads/{request.user.username}/{upload_id}_{file_name}',
            ContentFile(file_bytes)
        )
        
        full_path = default_storage.path(file_path)
        file_size = os.path.getsize(full_path)
        
        result = analyze_dataset(file_bytes, file_ext)
        
        Upload.objects.create(
            user=request.user,
            upload_id=upload_id,
            filename=file_name,
            file_path=file_path,
            rows=result['rows'],
            columns=result['columns'],
            file_size=file_size,
            column_names=result['column_names'],
            data_types=result['data_types'],
            missing_values=result['missing_values'],
            summary_stats=result['summary_stats'],
            data_preview=result['data_preview'],
            status='Completed'
        )
        
        analysis = {
            'upload_id': upload_id,
            'file_name': file_name,
            'rows': result['rows'],
            'columns': result['columns'],
            'column_names': result['column_names'],
            'data_types': result['data_types'],
            'missing_values': result['missing_values'],
            'summary_stats': result['summary_stats'],
            'data_preview': result['data_preview'],
            'message': 'File uploaded and analyzed successfully'
        }
        
        return Response(analysis, status=status.HTTP_200_OK)
        
    except Exception as e:
        print(f"❌ File upload error: {str(e)}")
        traceback.print_exc()
        return Response({
            'error': f'File processing failed: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_upload_history(request):
    """Get user's upload history"""
    print("=" * 50)
    print(f"📜 FETCH HISTORY - User: {request.user.username}")
    print("=" * 50)
    
    try:
        uploads = Upload.objects.filter(user=request.user).order_by('-upload_date')
        serializer = UploadSerializer(uploads, many=True)
        
        print(f"✅ Found {len(serializer.data)} uploads for {request.user.username}")
        
        return Response({
            'uploads': serializer.data,
            'total': len(serializer.data)
        }, status=status.HTTP_200_OK)
        
    except Exception as e:
        print(f"❌ Error fetching history: {str(e)}")
        traceback.print_exc()
        return Response({
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_upload_detail(request, upload_id):
    """Get detailed information about a specific upload"""
    print("=" * 50)
    print(f"🔍 FETCH UPLOAD DETAIL - User: {request.user.username}, Upload ID: {upload_id}")
    print("=" * 50)
    
    try:
        upload = Upload.objects.get(upload_id=upload_id, user=request.user)
        serializer = UploadSerializer(upload)
        
        print(f"✅ Upload detail found: {upload.filename}")
        
        return Response(serializer.data, status=status.HTTP_200_OK)
        
    except Upload.DoesNotExist:
        print(f"❌ Upload not found: {upload_id}")
        return Response({
            'error': 'Upload not found'
        }, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        print(f"❌ Error: {str(e)}")
        return Response({
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def delete_upload(request, upload_id):
    """Delete an upload and its associated files"""
    print("=" * 50)
    print(f"🗑️  DELETE UPLOAD - User: {request.user.username}, Upload ID: {upload_id}")
    print("=" * 50)
    
    try:
        upload = Upload.objects.get(upload_id=upload_id, user=request.user)
        filename = upload.filename
        file_path = upload.file_path
        
        if default_storage.exists(file_path):
            default_storage.delete(file_path)
            print(f"🗑️  Deleted file: {file_path}")
        
        upload.delete()
        print(f"✅ Upload deleted from database: {filename}")
        
        return Response({
            'message': f'Upload "{filename}" deleted successfully'
        }, status=status.HTTP_200_OK)
        
    except Upload.DoesNotExist:
        print(f"❌ Upload not found: {upload_id}")
        return Response({
            'error': 'Upload not found'
        }, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        print(f"❌ Delete error: {str(e)}")
        traceback.print_exc()
        return Response({
            'error': str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def download_pdf_report(request, upload_id):
    """Download PDF report for an upload"""
    print("=" * 50)
    print(f"📥 PDF DOWNLOAD - User: {request.user.username}, Upload ID: {upload_id}")
    print("=" * 50)
    
    try:
        upload = Upload.objects.get(upload_id=upload_id, user=request.user)
        
        if not default_storage.exists(upload.file_path):
            print(f"❌ File not found in storage: {upload.file_path}")
            return Response({
                'error': 'File not found in storage'
            }, status=status.HTTP_404_NOT_FOUND)
        
        file_ext = os.path.splitext(upload.filename)[1].lower()
        file_data = default_storage.open(upload.file_path, 'rb').read()
        analysis = analyze_dataset(file_data, file_ext)

        pdf_bytes = generate_pdf_report(
            filename=upload.filename,
            username=request.user.username,
            upload_id=upload_id,
            file_size=upload.file_size,
            analysis=analysis,
        )

        response = HttpResponse(pdf_bytes, content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="analysis_report_{upload_id}.pdf"'
        return response
        
    except Upload.DoesNotExist:
        print(f"❌ Upload not found: {upload_id}")
        return Response({
            'error': 'Upload not found'
        }, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        print(f"❌ PDF generation error: {str(e)}")
        traceback.print_exc()
        return Response({
            'error': f'PDF generation failed: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def bulk_delete_uploads(request):
    """Delete multiple uploads at once"""
    try:
        upload_ids = request.data.get('upload_ids', [])
        if not upload_ids:
            return Response({'error': 'No upload IDs provided'}, status=status.HTTP_400_BAD_REQUEST)
        
        uploads = Upload.objects.filter(upload_id__in=upload_ids, user=request.user)
        for upload in uploads:
            if default_storage.exists(upload.file_path):
                default_storage.delete(upload.file_path)
            upload.delete()
        
        return Response({'message': f'Deleted {len(uploads)} uploads'}, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def download_all_data(request):
    """Export all uploads as CSV"""
    try:
        uploads = Upload.objects.filter(user=request.user).order_by('-upload_date')
        
        export_data = []
        for upload in uploads:
            export_data.append({
                'filename': upload.filename,
                'upload_date': upload.upload_date.strftime('%Y-%m-%d %H:%M:%S'),
                'rows': upload.rows,
                'columns': upload.columns,
                'file_size_bytes': upload.file_size,
            })
        
        import csv
        response = HttpResponse(content_type='text/csv')
        response['Content-Disposition'] = f'attachment; filename="all_uploads_{datetime.now().strftime("%Y%m%d_%H%M%S")}.csv"'
        
        writer = csv.DictWriter(response, fieldnames=['filename', 'upload_date', 'rows', 'columns', 'file_size_bytes'])
        writer.writeheader()
        writer.writerows(export_data)
        
        return response
    except Exception as e:
        return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def delete_all_data(request):
    """Delete all uploads for the user"""
    try:
        uploads = Upload.objects.filter(user=request.user)
        count = uploads.count()
        
        for upload in uploads:
            if default_storage.exists(upload.file_path):
                default_storage.delete(upload.file_path)
            upload.delete()
        
        return Response({'message': f'Deleted {count} uploads and all associated data'}, status=status.HTTP_200_OK)
    except Exception as e:
        return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)