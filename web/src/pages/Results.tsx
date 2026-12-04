import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Navigation } from "@/components/Navigation";
import { Download, Upload, ArrowLeft, FileSpreadsheet, ChevronDown } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ScatterChart,
  Scatter,
} from "recharts";
import { toast } from "sonner";
import { apiClient } from "@/lib/api";

interface ColumnStats {
  count?: number;
  mean?: number | null;
  std?: number | null;
  min?: number | null;
  "25%"?: number | null;
  "50%"?: number | null;
  "75%"?: number | null;
  max?: number | null;
}

type DataRow = Record<string, string | number | null | undefined>;

interface UploadDetail {
  upload_id: string;
  filename: string;
  rows: number;
  columns: number;
  column_names: string[];
  data_types: Record<string, string>;
  missing_values: Record<string, number>;
  summary_stats: Record<string, ColumnStats>;
  data_preview: DataRow[];
  upload_date_formatted?: string;
}

const Results = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [uploadData, setUploadData] = useState<UploadDetail | null>(null);
  const [selectedParam, setSelectedParam] = useState<string>("");
  const [showAllRows, setShowAllRows] = useState(false);

  const fetchUploadDetails = useCallback(
    async (uploadId: string) => {
      setLoading(true);
      try {
        const result = await apiClient.getUploadDetail(uploadId);
        if (result.error) {
          toast.error(result.error);
          navigate("/dashboard");
          return;
        }
        if (result.data) {
          const detail = result.data as UploadDetail;
          setUploadData(detail);
          localStorage.setItem("current_upload_id", uploadId);
          const numericCols = Object.keys(detail.summary_stats || {});
          if (numericCols.length > 0) {
            setSelectedParam(numericCols[0]);
          }
        }
      } catch (error) {
        console.error("Failed to fetch upload details:", error);
        toast.error("Failed to load analysis results");
      } finally {
        setLoading(false);
      }
    },
    [navigate]
  );

  useEffect(() => {
    const queryId = searchParams.get("upload_id");
    const uploadId = queryId || localStorage.getItem("current_upload_id");
    if (!uploadId) {
      toast.error("No upload selected");
      navigate("/dashboard");
      return;
    }
    fetchUploadDetails(uploadId);
  }, [searchParams, navigate, fetchUploadDetails]);

  const handleDownloadPDF = async () => {
    if (!uploadData) return;
    try {
      const blob = await apiClient.downloadPDFReport(uploadData.upload_id);
      if (blob) {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `analysis_report_${uploadData.upload_id}.pdf`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        toast.success("PDF report downloaded");
      } else {
        toast.error("Failed to download PDF");
      }
    } catch {
      toast.error("Failed to download PDF report");
    }
  };

  const handleExportSummaryCSV = () => {
    if (!uploadData) return;
    const rows = ["Parameter,Count,Mean,StdDev,Min,Q1,Median,Q3,Max"];
    for (const col of Object.keys(uploadData.summary_stats || {})) {
      const st = uploadData.summary_stats[col] || {};
      rows.push(
        [
          `"${col.replace(/"/g, '""')}"`,
          st.count ?? "",
          st.mean ?? "",
          st.std ?? "",
          st.min ?? "",
          st["25%"] ?? "",
          st["50%"] ?? "",
          st["75%"] ?? "",
          st.max ?? "",
        ].join(",")
      );
    }
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `summary_${uploadData.filename.replace(/\.[^.]+$/, "")}.csv`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
    toast.success("Summary CSV exported");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="container mx-auto px-6 py-24 text-center text-muted-foreground">
          Loading analysis results...
        </div>
      </div>
    );
  }

  if (!uploadData) return null;

  const summaryStats = uploadData.summary_stats || {};
  const columns = uploadData.column_names || [];
  const numericColumns = Object.keys(summaryStats);
  const dataPreview = uploadData.data_preview || [];
  const activeParam = selectedParam || numericColumns[0] || "";
  const secondParam = numericColumns[1] || "";

  const totalCells = Math.max(uploadData.rows * uploadData.columns, 1);
  const totalMissing = Object.values(uploadData.missing_values || {}).reduce((a, b) => a + b, 0);
  const completeness = (((totalCells - totalMissing) / totalCells) * 100).toFixed(1);

  const seriesData = dataPreview.slice(0, 30).map((row, idx) => ({
    sample: row[columns[0]] ? String(row[columns[0]]).slice(0, 10) : `#${idx + 1}`,
    value: Number(row[activeParam]) || 0,
    secondValue: secondParam ? Number(row[secondParam]) || 0 : 0,
  }));

  const visibleRows = showAllRows ? dataPreview : dataPreview.slice(0, 15);

  const fmt = (n?: number | null) =>
    n === null || n === undefined || Number.isNaN(n) ? "—" : Number(n).toFixed(2);

  const isOutlier = (col: string, val: unknown): boolean => {
    const st = summaryStats[col];
    if (!st || st.mean == null || !st.std || st.std === 0) return false;
    const num = Number(val);
    if (Number.isNaN(num)) return false;
    return Math.abs(num - st.mean) > 2 * st.std;
  };

  const corrCols = numericColumns.slice(0, 5);
  const pearson = (a: string, b: string): number => {
    if (a === b) return 1;
    const pairs: Array<[number, number]> = [];
    for (const row of dataPreview) {
      const x = Number(row[a]);
      const y = Number(row[b]);
      if (!Number.isNaN(x) && !Number.isNaN(y)) pairs.push([x, y]);
    }
    if (pairs.length < 2) return 0;
    const mx = pairs.reduce((s, p) => s + p[0], 0) / pairs.length;
    const my = pairs.reduce((s, p) => s + p[1], 0) / pairs.length;
    let num = 0;
    let dx2 = 0;
    let dy2 = 0;
    for (const [x, y] of pairs) {
      const dx = x - mx;
      const dy = y - my;
      num += dx * dy;
      dx2 += dx * dx;
      dy2 += dy * dy;
    }
    const denom = Math.sqrt(dx2 * dy2);
    return denom === 0 ? 0 : num / denom;
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />

      <main className="container mx-auto max-w-6xl px-6 py-8 space-y-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <Button
              variant="ghost"
              size="sm"
              className="mb-2 -ml-2 text-muted-foreground"
              onClick={() => navigate("/dashboard")}
            >
              <ArrowLeft className="h-4 w-4 mr-1.5" />
              Back to Dashboard
            </Button>
            <div className="flex items-center gap-2.5">
              <FileSpreadsheet className="h-6 w-6 text-primary" />
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">
                {uploadData.filename}
              </h1>
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              {uploadData.upload_date_formatted ? `Uploaded ${uploadData.upload_date_formatted} · ` : ""}
              ID: <span className="font-mono">{uploadData.upload_id.slice(0, 8)}</span>
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Button variant="outline" onClick={() => navigate("/main")}>
              <Upload className="h-4 w-4 mr-2" />
              New Upload
            </Button>
            {numericColumns.length > 0 && (
              <Button variant="outline" onClick={handleExportSummaryCSV}>
                <Download className="h-4 w-4 mr-2" />
                Export Stats CSV
              </Button>
            )}
            <Button onClick={handleDownloadPDF}>
              <Download className="h-4 w-4 mr-2" />
              Download PDF Report
            </Button>
          </div>
        </div>

        {/* 60-30-10 KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-sm border border-border bg-card p-5">
            <p className="font-mono text-xs font-medium uppercase tracking-wider text-muted-foreground">Total Rows</p>
            <p className="font-mono text-2xl font-bold mt-1 text-foreground">{uploadData.rows.toLocaleString()}</p>
          </div>
          <div className="rounded-sm border border-border bg-card p-5">
            <p className="font-mono text-xs font-medium uppercase tracking-wider text-muted-foreground">Columns</p>
            <p className="font-mono text-2xl font-bold mt-1 text-foreground">{uploadData.columns}</p>
          </div>
          <div className="rounded-sm border border-border bg-card p-5">
            <p className="font-mono text-xs font-medium uppercase tracking-wider text-muted-foreground">Numeric Params</p>
            <p className="font-mono text-2xl font-bold mt-1 text-foreground">{numericColumns.length}</p>
          </div>
          <div className="rounded-sm bg-secondary text-secondary-foreground p-5 border border-white/10">
            <p className="font-mono text-xs font-medium uppercase tracking-wider text-neutral-400">Completeness</p>
            <p className="font-mono text-2xl font-bold mt-1 text-primary">{completeness}%</p>
          </div>
        </div>

        {/* Schema & Missingness Audit Strip */}
        <section className="rounded-sm border border-border bg-card p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Schema &amp; Data Quality Audit
            </h2>
            <span className="font-mono text-xs text-muted-foreground">
              {totalMissing} missing cells total
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {columns.map((col) => {
              const dtype = uploadData.data_types?.[col] || "object";
              const miss = uploadData.missing_values?.[col] || 0;
              return (
                <div
                  key={col}
                  className="inline-flex items-center gap-2 rounded-sm border border-border bg-background px-2.5 py-1.5 font-mono text-xs"
                >
                  <span className="font-medium text-foreground">{col}</span>
                  <span className="text-[10px] uppercase px-1.5 py-0.5 rounded-sm bg-muted text-muted-foreground">
                    {dtype}
                  </span>
                  {miss > 0 && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-primary/15 text-primary font-semibold">
                      {miss} NA
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {numericColumns.length > 0 && (
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <h2 className="text-xl font-semibold text-foreground">Parameter Visualizations</h2>
              <div className="flex flex-wrap gap-1.5">
                {numericColumns.map((col) => (
                  <Button
                    key={col}
                    size="sm"
                    variant={activeParam === col ? "default" : "outline"}
                    onClick={() => setSelectedParam(col)}
                  >
                    {col}
                  </Button>
                ))}
              </div>
            </div>

            <div className="grid lg:grid-cols-2 gap-6">
              <div className="rounded-xl border border-border bg-card p-5">
                <h3 className="text-sm font-semibold mb-4 text-foreground">{activeParam} — Sample Trend</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={seriesData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="sample" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="value"
                        name={activeParam}
                        stroke="#E84A27"
                        strokeWidth={2}
                        dot={{ r: 3, fill: "#111315" }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-card p-5">
                <h3 className="text-sm font-semibold mb-4 text-foreground">{activeParam} — Unit Comparison</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={seriesData.slice(0, 15)}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="sample" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="value" name={activeParam} fill="#111315" radius={[2, 2, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {secondParam && (
              <div className="rounded-xl border border-border bg-card p-5">
                <h3 className="text-sm font-semibold mb-4 text-foreground">
                  Correlation Scatter: {activeParam} vs {secondParam}
                </h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis type="number" dataKey="value" name={activeParam} tick={{ fontSize: 11 }} />
                      <YAxis type="number" dataKey="secondValue" name={secondParam} tick={{ fontSize: 11 }} />
                      <Tooltip cursor={{ strokeDasharray: "3 3" }} />
                      <Scatter name="Samples" data={seriesData} fill="#E84A27" />
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </section>
        )}

        {corrCols.length >= 2 && (
          <section className="rounded-sm border border-border bg-card overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex items-center justify-between">
              <h2 className="text-base font-semibold text-foreground">Parameter Correlation Matrix (Pearson r)</h2>
              <span className="font-mono text-[11px] text-muted-foreground">TOP {corrCols.length} NUMERIC PARAMS</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono">
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 text-left">Parameter</th>
                    {corrCols.map((c) => (
                      <th key={c} className="px-4 py-2.5 text-right">{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {corrCols.map((rCol) => (
                    <tr key={rCol}>
                      <td className="px-4 py-2.5 font-semibold text-foreground">{rCol}</td>
                      {corrCols.map((cCol) => {
                        const rVal = pearson(rCol, cCol);
                        const strong = rCol !== cCol && Math.abs(rVal) >= 0.7;
                        return (
                          <td
                            key={cCol}
                            className={`px-4 py-2.5 text-right ${
                              rCol === cCol
                                ? "text-muted-foreground"
                                : strong
                                ? "text-primary font-semibold bg-primary/5"
                                : "text-foreground"
                            }`}
                          >
                            {rVal.toFixed(2)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {numericColumns.length > 0 && (
          <section className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="px-5 py-4 bg-secondary text-secondary-foreground">
              <h2 className="text-base font-semibold text-white">Statistical Summary</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/60 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 text-left">Parameter</th>
                    <th className="px-4 py-3 text-right">Count</th>
                    <th className="px-4 py-3 text-right">Mean</th>
                    <th className="px-4 py-3 text-right">Std Dev</th>
                    <th className="px-4 py-3 text-right">Min</th>
                    <th className="px-4 py-3 text-right">Q1 (25%)</th>
                    <th className="px-4 py-3 text-right">Median</th>
                    <th className="px-4 py-3 text-right">Q3 (75%)</th>
                    <th className="px-4 py-3 text-right">Max</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {numericColumns.map((col) => {
                    const st = summaryStats[col] || {};
                    return (
                      <tr key={col} className="hover:bg-muted/30">
                        <td className="px-4 py-3 font-medium">{col}</td>
                        <td className="px-4 py-3 text-right font-mono">{st.count ?? "—"}</td>
                        <td className="px-4 py-3 text-right font-mono">{fmt(st.mean)}</td>
                        <td className="px-4 py-3 text-right font-mono">{fmt(st.std)}</td>
                        <td className="px-4 py-3 text-right font-mono">{fmt(st.min)}</td>
                        <td className="px-4 py-3 text-right font-mono">{fmt(st["25%"])}</td>
                        <td className="px-4 py-3 text-right font-mono">{fmt(st["50%"])}</td>
                        <td className="px-4 py-3 text-right font-mono">{fmt(st["75%"])}</td>
                        <td className="px-4 py-3 text-right font-mono">{fmt(st.max)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {dataPreview.length > 0 && (
          <section className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex items-center justify-between">
              <h2 className="text-lg font-semibold">
                Data Preview ({visibleRows.length} of {dataPreview.length} preview rows)
              </h2>
              {dataPreview.length > 15 && (
                <Button variant="outline" size="sm" onClick={() => setShowAllRows((v) => !v)}>
                  {showAllRows ? "Show Less" : "Show All"}
                  <ChevronDown className={`h-4 w-4 ml-1.5 transition-transform ${showAllRows ? "rotate-180" : ""}`} />
                </Button>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                  <tr>
                    {columns.map((col) => (
                      <th key={col} className="px-4 py-2.5 text-left whitespace-nowrap">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {visibleRows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-muted/30">
                      {columns.map((col) => {
                        const val = row[col] ?? "N/A";
                        const flagged = isOutlier(col, val);
                        return (
                          <td
                            key={col}
                            title={flagged ? "Value > 2σ from parameter mean" : undefined}
                            className={`px-4 py-2 whitespace-nowrap font-mono text-xs ${
                              flagged ? "text-primary font-semibold bg-primary/10" : ""
                            }`}
                          >
                            {String(val)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </div>
  );
};

export default Results;
