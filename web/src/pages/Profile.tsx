import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Navigation } from "@/components/Navigation";
import { LogOut, KeyRound, Download, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { apiClient } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

interface UploadHistory {
  id: number;
  upload_id: string;
  filename: string;
  upload_date: string;
  rows: number;
  status: string;
}

const Profile = () => {
  const navigate = useNavigate();
  const { user, logout, updateUser } = useAuth();
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [uploadsHistory, setUploadsHistory] = useState<UploadHistory[]>([]);
  const [formData, setFormData] = useState({
    fullName: "",
    username: "",
    email: "",
    dateOfBirth: "",
    gender: "",
  });
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  useEffect(() => {
    fetchProfile();
    fetchUploadHistory();
  }, []);

  const fetchUploadHistory = async () => {
    try {
      const result = await apiClient.getUploadHistory();
      const payload = result.data as { uploads?: UploadHistory[] } | undefined;
      if (payload?.uploads) {
        setUploadsHistory(payload.uploads);
      }
    } catch (error) {
      console.error("Failed to fetch upload history:", error);
    }
  };

  const fetchProfile = async () => {
    setLoading(true);
    try {
      const result = await apiClient.getProfile();
      if (result.error) {
        toast.error(result.error);
        return;
      }
      if (result.data) {
        const data = result.data as {
          full_name?: string;
          username?: string;
          email?: string;
          date_of_birth?: string;
          gender?: string;
        };
        setFormData({
          fullName: data.full_name || "",
          username: data.username || "",
          email: data.email || "",
          dateOfBirth: data.date_of_birth || "",
          gender: data.gender || "",
        });
      }
    } catch {
      toast.error("Failed to load profile");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload: { full_name?: string; date_of_birth?: string; gender?: string } = {
        full_name: formData.fullName,
        gender: formData.gender || undefined,
      };
      if (formData.dateOfBirth) {
        payload.date_of_birth = formData.dateOfBirth;
      }

      const result = await apiClient.updateProfile(payload);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      updateUser({ full_name: formData.fullName });
      toast.success("Profile updated successfully");
      setEditing(false);
    } catch {
      toast.error("Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordForm.newPassword.length < 8) {
      toast.error("New password must be at least 8 characters");
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }

    setChangingPassword(true);
    try {
      const result = await apiClient.changePassword(
        passwordForm.currentPassword,
        passwordForm.newPassword
      );
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Password changed successfully");
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch {
      toast.error("Failed to change password");
    } finally {
      setChangingPassword(false);
    }
  };

  const handleLogout = () => {
    logout();
    toast.success("Logged out successfully");
    navigate("/");
  };

  const handleDeleteAccount = async () => {
    if (!confirm("Are you sure you want to delete your account? This action cannot be undone.")) {
      return;
    }
    try {
      const result = await apiClient.deleteAccount();
      if (result.error) {
        toast.error(result.error);
        return;
      }
      logout();
      toast.success("Account deleted successfully");
      navigate("/");
    } catch {
      toast.error("Failed to delete account");
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />

      <main className="py-10 px-6">
        <div className="container mx-auto max-w-2xl space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Settings &amp; Profile</h1>
              <p className="text-muted-foreground mt-1">
                {user?.is_guest
                  ? "Managing temporary Guest session preferences and uploads"
                  : "Manage your account details, security, and uploaded data"}
              </p>
            </div>
            <Button onClick={handleLogout} variant="outline" className="rounded-sm">
              <LogOut className="h-4 w-4 mr-2" />
              {user?.is_guest ? "Exit Guest" : "Logout"}
            </Button>
          </div>

          {/* Profile Form */}
          <div className="bg-card border border-border rounded-sm p-6 space-y-5">
            {loading ? (
              <p className="text-sm text-muted-foreground py-4">Loading profile...</p>
            ) : (
              <>
                <div className="space-y-2">
                  <Label htmlFor="fullName">Full Name</Label>
                  <Input
                    id="fullName"
                    type="text"
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    disabled={!editing}
                    className="rounded-sm"
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="username">Username</Label>
                    <Input
                      id="username"
                      type="text"
                      value={formData.username}
                      disabled
                      className="rounded-sm bg-muted text-muted-foreground font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      value={formData.email}
                      disabled
                      className="rounded-sm bg-muted text-muted-foreground font-mono text-xs"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="dateOfBirth">Date of Birth</Label>
                    <Input
                      id="dateOfBirth"
                      type="date"
                      value={formData.dateOfBirth}
                      onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
                      disabled={!editing}
                      className="rounded-sm"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="gender">Gender</Label>
                    <Select
                      value={formData.gender}
                      onValueChange={(value) => setFormData({ ...formData, gender: value })}
                      disabled={!editing}
                    >
                      <SelectTrigger className="rounded-sm">
                        <SelectValue placeholder="Select gender" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="male">Male</SelectItem>
                        <SelectItem value="female">Female</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                        <SelectItem value="prefer-not">Prefer not to say</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex gap-3 pt-1">
                  {!editing ? (
                    <Button onClick={() => setEditing(true)} className="rounded-sm">
                      Edit Profile
                    </Button>
                  ) : (
                    <>
                      <Button onClick={handleSave} disabled={saving} className="rounded-sm">
                        {saving ? "Saving..." : "Save Changes"}
                      </Button>
                      <Button
                        onClick={() => {
                          setEditing(false);
                          fetchProfile();
                        }}
                        variant="outline"
                        className="rounded-sm"
                      >
                        Cancel
                      </Button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Password Security */}
          <div className="bg-card border border-border rounded-sm p-6 space-y-4">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-primary" />
              <h2 className="text-lg font-semibold">Security &amp; Password</h2>
            </div>

            {user?.is_guest ? (
              <div className="flex items-center justify-between gap-4 rounded-sm bg-muted/60 border border-border p-4">
                <p className="text-sm text-muted-foreground">
                  Password management is available for registered accounts.
                </p>
                <Button size="sm" onClick={() => navigate("/auth/signup")}>
                  Create Account
                </Button>
              </div>
            ) : (
              <form onSubmit={handleChangePassword} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="currentPassword">Current Password</Label>
                  <Input
                    id="currentPassword"
                    type="password"
                    value={passwordForm.currentPassword}
                    onChange={(e) =>
                      setPasswordForm({ ...passwordForm, currentPassword: e.target.value })
                    }
                    required
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="newPassword">New Password</Label>
                    <Input
                      id="newPassword"
                      type="password"
                      placeholder="Min 8 characters"
                      value={passwordForm.newPassword}
                      onChange={(e) =>
                        setPasswordForm({ ...passwordForm, newPassword: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirmNewPassword">Confirm New Password</Label>
                    <Input
                      id="confirmNewPassword"
                      type="password"
                      value={passwordForm.confirmPassword}
                      onChange={(e) =>
                        setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })
                      }
                      required
                    />
                  </div>
                </div>
                <Button type="submit" variant="secondary" disabled={changingPassword} className="rounded-sm">
                  {changingPassword ? "Updating..." : "Update Password"}
                </Button>
              </form>
            )}
          </div>

          {/* Statistics */}
          <div className="bg-card border border-border rounded-sm p-6">
            <h2 className="text-lg font-semibold mb-4">Statistics</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="bg-muted/60 border border-border rounded-sm p-4">
                <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                  Total Files Analyzed
                </p>
                <p className="text-2xl font-bold mt-1">{uploadsHistory.length}</p>
              </div>
              <div className="bg-muted/60 border border-border rounded-sm p-4">
                <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                  Total Data Rows
                </p>
                <p className="text-2xl font-bold mt-1">
                  {uploadsHistory.reduce((acc, u) => acc + (u.rows || 0), 0).toLocaleString()}
                </p>
              </div>
            </div>
          </div>

          {/* Data Management */}
          <div className="bg-card border border-border rounded-sm p-6">
            <h2 className="text-lg font-semibold mb-1.5">Data Management</h2>
            <p className="text-sm text-muted-foreground mb-4">
              Download a CSV index of all your analyzed files or permanently delete all uploaded datasets.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button
                onClick={async () => {
                  try {
                    const blob = await apiClient.downloadAllData();
                    if (blob) {
                      const url = window.URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = `all_uploads_${new Date().toISOString().split("T")[0]}.csv`;
                      document.body.appendChild(a);
                      a.click();
                      window.URL.revokeObjectURL(url);
                      document.body.removeChild(a);
                      toast.success("All data downloaded successfully");
                    }
                  } catch {
                    toast.error("Failed to download data");
                  }
                }}
                variant="outline"
                className="rounded-sm"
              >
                <Download className="h-4 w-4 mr-2" />
                Download All Data
              </Button>
              <Button
                onClick={async () => {
                  if (!confirm("Are you sure you want to delete ALL your uploaded data? This cannot be undone.")) {
                    return;
                  }
                  try {
                    const result = await apiClient.deleteAllData();
                    if (result.error) {
                      toast.error(result.error);
                      return;
                    }
                    setUploadsHistory([]);
                    localStorage.removeItem("current_upload_id");
                    toast.success("All data deleted successfully");
                  } catch {
                    toast.error("Failed to delete data");
                  }
                }}
                variant="outline"
                className="rounded-sm text-destructive hover:text-destructive"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete All Data
              </Button>
            </div>
          </div>

          {/* Account Management */}
          <div className="bg-destructive/5 border border-destructive/20 rounded-sm p-6">
            <h2 className="text-lg font-semibold mb-1.5">Account Management</h2>
            <p className="text-sm text-muted-foreground mb-4">
              Once you delete your account, all uploaded files and profile data are permanently removed.
            </p>
            <Button onClick={handleDeleteAccount} variant="destructive" className="rounded-sm">
              Delete Account
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Profile;
