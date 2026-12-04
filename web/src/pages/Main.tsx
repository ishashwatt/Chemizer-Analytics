import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Navigation } from "@/components/Navigation";
import { Upload, FileSpreadsheet, Sparkles, CheckCircle2, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { apiClient } from "@/lib/api";

const SAMPLE_CSV = `Equipment_ID,Equipment_Type,Flowrate_L_min,Pressure_bar,Temperature_C,Power_kW,Efficiency_pct,Status
P-101,Centrifugal Pump,245.4,4.8,68.2,18.5,84.2,Nominal
P-102,Centrifugal Pump,238.1,4.6,67.5,18.1,83.6,Nominal
R-201,Batch Reactor,118.0,12.4,142.5,42.0,91.0,Nominal
R-202,Batch Reactor,121.6,12.9,145.1,43.2,90.4,Nominal
HX-301,Heat Exchanger,310.8,3.2,91.0,12.4,78.5,Watch
HX-302,Heat Exchanger,305.2,3.1,88.4,12.1,79.8,Nominal
C-105,Gas Compressor,420.1,18.6,115.4,64.8,86.7,Nominal
C-106,Gas Compressor,412.7,18.1,113.9,63.5,87.1,Nominal
V-401,Distillation Column,185.3,2.4,178.0,51.2,88.9,Nominal
V-402,Distillation Column,190.8,2.5,180.4,52.6,88.1,Nominal
F-501,Rotary Filter,95.4,1.8,44.2,9.8,76.4,Watch
F-502,Rotary Filter,98.1,1.9,43.8,9.6,77.9,Nominal
M-601,Static Mixer,260.0,5.2,72.1,14.3,85.0,Nominal
P-103,Positive Disp Pump,142.5,9.4,81.3,22.7,89.3,Nominal
HX-303,Plate Exchanger,288.4,3.6,85.2,11.2,82.4,Nominal`;

const Main = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const progressMessages = [
    "Uploading dataset...",
    "Parsing rows and headers...",
    "Inferring parameter types...",
    "Computing summary statistics...",
    "Finalizing analysis...",
  ];

  const getProgressMessage = () => {
    const idx = Math.floor((progress / 100) * (progressMessages.length - 1));
    return progressMessages[Math.min(idx, progressMessages.length - 1)];
  };

  const validateAndSetFile = (file: File) => {
    const lowerName = file.name.toLowerCase();
    const validExt = lowerName.endsWith(".csv") || lowerName.endsWith(".xlsx");
    const validMime = [
      "text/csv",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ].includes(file.type);

    if (validExt || validMime) {
      setSelectedFile(file);
      toast.success(`Selected ${file.name}`);
    } else {
      toast.error("Please select a valid .csv or .xlsx file");
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) validateAndSetFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) validateAndSetFile(file);
  };

  const handleLoadSample = () => {
    const sampleFile = new File([SAMPLE_CSV], "sample_chemical_equipment.csv", {
      type: "text/csv",
    });
    setSelectedFile(sampleFile);
    toast.success("Loaded sample chemical equipment dataset (15 units)");
  };

  const handleUploadAndAnalyze = async () => {
    if (!selectedFile) {
      toast.error("Please select a file first");
      return;
    }

    setUploading(true);
    setProgress(10);

    try {
      const result = await apiClient.uploadFile(selectedFile, (pct) => {
        setProgress(pct);
      });

      if (result.error) {
        toast.error(result.error);
        setUploading(false);
        setProgress(0);
        return;
      }

      if (result.data) {
        const data = result.data as { upload_id?: string; id?: string };
        const uploadId = data.upload_id || data.id;
        if (uploadId) {
          localStorage.setItem("current_upload_id", String(uploadId));
        }
        toast.success("Analysis completed");
        setUploading(false);
        setProgress(0);
        navigate(uploadId ? `/results?upload_id=${uploadId}` : "/results");
      }
    } catch (error) {
      console.error("Upload error:", error);
      toast.error("Failed to upload file. Please verify the backend server is running.");
      setUploading(false);
      setProgress(0);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />

      <main className="container mx-auto max-w-3xl px-6 py-12">
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">Upload Equipment Data</h1>
            <p className="text-muted-foreground mt-1">
              Upload a CSV or Excel (.xlsx) file to compute parameter statistics and generate visual reports.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={handleLoadSample} disabled={uploading}>
            <Sparkles className="h-4 w-4 mr-2 text-primary" />
            Load Sample Dataset
          </Button>
        </div>

        <div className="rounded-xl border border-border bg-card p-8 shadow-sm">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx"
            onChange={handleFileSelect}
            className="hidden"
            id="file-upload"
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => !uploading && fileInputRef.current?.click()}
            className={`cursor-pointer rounded-lg border-2 border-dashed p-10 text-center transition-colors ${isDragging
              ? "border-primary bg-primary/5"
              : "border-border hover:border-primary/60 hover:bg-muted/40"
              }`}
          >
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-sm bg-secondary text-white">
              <FileSpreadsheet className="h-6 w-6 text-primary" />
            </div>
            <p className="text-base font-medium">
              Drop your CSV or Excel file here, or <span className="text-primary underline">browse</span>
            </p>
            <p className="text-xs text-muted-foreground mt-1.5">
              Supported formats: .csv, .xlsx
            </p>
          </div>

          {selectedFile && (
            <div className="mt-6 flex items-center justify-between rounded-lg border border-border bg-muted/40 px-4 py-3">
              <div className="flex items-center gap-3 min-w-0">
                <CheckCircle2 className="h-5 w-5 text-primary shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{selectedFile.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {(selectedFile.size / 1024).toFixed(1)} KB
                  </p>
                </div>
              </div>
              {!uploading && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setSelectedFile(null)}
                  aria-label="Remove selected file"
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          )}

          {uploading && (
            <div className="mt-6 space-y-2">
              <div className="flex justify-between text-xs font-medium">
                <span className="text-muted-foreground">{getProgressMessage()}</span>
                <span>{progress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-primary transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          <div className="mt-6 flex justify-end">
            <Button
              size="lg"
              onClick={handleUploadAndAnalyze}
              disabled={!selectedFile || uploading}
              className="w-full sm:w-auto"
            >
              <Upload className="h-4 w-4 mr-2" />
              {uploading ? "Analyzing..." : "Upload & Analyze"}
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Main;
