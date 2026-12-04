"""Pure-Python CSV/Excel analytics and vector PDF report generator.

Avoids native C-extension dependencies (like pandas/matplotlib) so the backend
runs reliably in restricted Windows environments as well as Linux/macOS.
"""

from __future__ import annotations

import csv
import io
import math
import statistics
from datetime import datetime
from typing import Any

import openpyxl
from reportlab.graphics.charts.barcharts import VerticalBarChart
from reportlab.graphics.charts.lineplots import LinePlot
from reportlab.graphics.shapes import Drawing, Rect, String
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

OBSIDIAN = colors.HexColor("#111315")
ALABASTER = colors.HexColor("#F4F2ED")
VERMILION = colors.HexColor("#E84A27")
SLATE_MUTED = colors.HexColor("#525860")
BORDER_RULE = colors.HexColor("#D8D4CA")


def _try_parse_number(val: Any) -> float | None:
    if val is None or isinstance(val, bool):
        return None
    if isinstance(val, (int, float)):
        f = float(val)
        return None if (math.isnan(f) or math.isinf(f)) else f
    s = str(val).strip()
    if not s or s.lower() in {"na", "n/a", "null", "none", "nan", "-"}:
        return None
    try:
        cleaned = s.replace(",", "")
        if cleaned.endswith("%") and len(cleaned) > 1:
            cleaned = cleaned[:-1].strip()
        f = float(cleaned)
        return None if (math.isnan(f) or math.isinf(f)) else f
    except ValueError:
        return None


def _is_missing(val: Any) -> bool:
    if val is None:
        return True
    s = str(val).strip()
    return s == "" or s.lower() in {"na", "n/a", "null", "none", "nan"}


def _percentile(sorted_vals: list[float], p: float) -> float:
    if not sorted_vals:
        return 0.0
    if len(sorted_vals) == 1:
        return sorted_vals[0]
    k = (len(sorted_vals) - 1) * p
    f = math.floor(k)
    c = math.ceil(k)
    if f == c:
        return sorted_vals[int(k)]
    return sorted_vals[f] * (c - k) + sorted_vals[c] * (k - f)


def parse_tabular_bytes(file_bytes: bytes, file_ext: str) -> tuple[list[str], list[dict[str, Any]]]:
    """Parse CSV or XLSX bytes into (headers, rows_as_dicts)."""
    ext = file_ext.lower()
    if ext == ".csv":
        text: str
        for enc in ("utf-8-sig", "utf-8", "latin-1"):
            try:
                text = file_bytes.decode(enc)
                break
            except UnicodeDecodeError:
                continue
        else:
            text = file_bytes.decode("utf-8", errors="replace")

        reader = csv.DictReader(io.StringIO(text))
        if not reader.fieldnames:
            raise ValueError("CSV file has no header row.")
        headers = [str(h).strip() if h is not None else f"Column_{i+1}" for i, h in enumerate(reader.fieldnames)]
        rows: list[dict[str, Any]] = []
        for raw_row in reader:
            row_dict: dict[str, Any] = {}
            for orig_h, clean_h in zip(reader.fieldnames, headers):
                row_dict[clean_h] = raw_row.get(orig_h)
            if any(not _is_missing(v) for v in row_dict.values()):
                rows.append(row_dict)
        return headers, rows

    if ext in (".xlsx", ".xlsm"):
        wb = openpyxl.load_workbook(io.BytesIO(file_bytes), read_only=True, data_only=True)
        ws = wb.active
        iter_rows = ws.iter_rows(values_only=True)
        try:
            header_row = next(iter_rows)
        except StopIteration as exc:
            wb.close()
            raise ValueError("Excel workbook is empty.") from exc

        headers = [
            str(h).strip() if h is not None and str(h).strip() else f"Column_{i+1}"
            for i, h in enumerate(header_row)
        ]
        rows = []
        for vals in iter_rows:
            row_dict = {
                headers[i]: (vals[i] if i < len(vals) else None)
                for i in range(len(headers))
            }
            if any(not _is_missing(v) for v in row_dict.values()):
                rows.append(row_dict)
        wb.close()
        return headers, rows

    raise ValueError(f"Unsupported file extension '{ext}'. Please upload a .csv or .xlsx file.")


def analyze_dataset(file_bytes: bytes, file_ext: str) -> dict[str, Any]:
    """Compute schema, missingness, summary stats, and preview for an uploaded dataset."""
    headers, raw_rows = parse_tabular_bytes(file_bytes, file_ext)
    row_count = len(raw_rows)
    col_count = len(headers)

    data_types: dict[str, str] = {}
    missing_values: dict[str, int] = {}
    summary_stats: dict[str, dict[str, float | int | None]] = {}
    numeric_cols: dict[str, list[float]] = {}

    for col in headers:
        miss = 0
        parsed_nums: list[float] = []
        non_missing_count = 0
        all_int = True

        for row in raw_rows:
            val = row.get(col)
            if _is_missing(val):
                miss += 1
                continue
            non_missing_count += 1
            num = _try_parse_number(val)
            if num is not None:
                parsed_nums.append(num)
                if not float(num).is_integer():
                    all_int = False

        missing_values[col] = miss

        is_numeric = non_missing_count > 0 and (len(parsed_nums) / non_missing_count) >= 0.8
        if is_numeric and parsed_nums:
            data_types[col] = "int64" if all_int else "float64"
            numeric_cols[col] = parsed_nums
            sorted_vals = sorted(parsed_nums)
            std_val = statistics.stdev(parsed_nums) if len(parsed_nums) > 1 else 0.0
            summary_stats[col] = {
                "count": len(parsed_nums),
                "mean": round(statistics.mean(parsed_nums), 4),
                "std": round(std_val, 4),
                "min": round(sorted_vals[0], 4),
                "25%": round(_percentile(sorted_vals, 0.25), 4),
                "50%": round(_percentile(sorted_vals, 0.50), 4),
                "75%": round(_percentile(sorted_vals, 0.75), 4),
                "max": round(sorted_vals[-1], 4),
            }
        else:
            data_types[col] = "object"

    data_preview: list[dict[str, Any]] = []
    for row in raw_rows[:100]:
        clean_row: dict[str, Any] = {}
        for col in headers:
            val = row.get(col)
            if _is_missing(val):
                clean_row[col] = "N/A"
            elif col in numeric_cols:
                num = _try_parse_number(val)
                if num is not None:
                    clean_row[col] = int(num) if data_types[col] == "int64" and float(num).is_integer() else round(num, 4)
                else:
                    clean_row[col] = str(val)
            else:
                clean_row[col] = str(val)
        data_preview.append(clean_row)

    return {
        "rows": row_count,
        "columns": col_count,
        "column_names": headers,
        "data_types": data_types,
        "missing_values": missing_values,
        "summary_stats": summary_stats,
        "data_preview": data_preview,
    }


def _pearson_corr(data_preview: list[dict[str, Any]], col_a: str, col_b: str) -> float:
    if col_a == col_b:
        return 1.0
    pairs: list[tuple[float, float]] = []
    for row in data_preview:
        x = _try_parse_number(row.get(col_a))
        y = _try_parse_number(row.get(col_b))
        if x is not None and y is not None:
            pairs.append((x, y))
    if len(pairs) < 2:
        return 0.0
    mx = sum(p[0] for p in pairs) / len(pairs)
    my = sum(p[1] for p in pairs) / len(pairs)
    num = sum((x - mx) * (y - my) for x, y in pairs)
    dx2 = sum((x - mx) ** 2 for x, _ in pairs)
    dy2 = sum((y - my) ** 2 for _, y in pairs)
    denom = math.sqrt(dx2 * dy2)
    return 0.0 if denom == 0 else num / denom


def _build_header_banner(filename: str, timestamp: str) -> Drawing:
    drawing = Drawing(515, 58)
    drawing.add(Rect(0, 0, 515, 58, fillColor=OBSIDIAN, strokeColor=None))
    drawing.add(Rect(0, 0, 515, 3, fillColor=VERMILION, strokeColor=None))
    drawing.add(String(16, 36, "CHEMIZER ANALYTICS // EQUIPMENT AUDIT REPORT", fontName="Helvetica-Bold", fontSize=13, fillColor=colors.white))
    drawing.add(String(16, 17, f"Dataset: {filename[:52]}   |   Generated: {timestamp}", fontName="Helvetica", fontSize=8.5, fillColor=colors.HexColor("#CBD5E1")))
    return drawing


def _build_bar_chart_drawing(summary_stats: dict[str, dict[str, Any]]) -> Drawing | None:
    cols = list(summary_stats.keys())[:8]
    if not cols:
        return None

    means = [float(summary_stats[c].get("mean") or 0) for c in cols]
    maxs = [float(summary_stats[c].get("max") or 0) for c in cols]

    drawing = Drawing(510, 195)
    drawing.add(Rect(0, 0, 510, 195, fillColor=ALABASTER, strokeColor=BORDER_RULE, strokeWidth=0.6))
    drawing.add(String(14, 177, "Parameter Comparison: Mean (Obsidian) vs. Peak (Vermilion)", fontSize=10, fontName="Helvetica-Bold", fillColor=OBSIDIAN))

    chart = VerticalBarChart()
    chart.x = 45
    chart.y = 28
    chart.height = 135
    chart.width = 445
    chart.data = [means, maxs]
    chart.categoryAxis.categoryNames = [c[:11] for c in cols]
    chart.categoryAxis.labels.boxAnchor = "n"
    chart.categoryAxis.labels.fontSize = 7.5
    chart.valueAxis.labels.fontSize = 7.5
    chart.bars[0].fillColor = OBSIDIAN
    chart.bars[1].fillColor = VERMILION
    drawing.add(chart)
    return drawing


def _build_trend_drawing(data_preview: list[dict[str, Any]], col: str, accent_color: colors.Color) -> Drawing | None:
    points = []
    for idx, row in enumerate(data_preview[:40]):
        num = _try_parse_number(row.get(col))
        if num is not None:
            points.append((idx + 1, num))
    if len(points) < 2:
        return None

    drawing = Drawing(510, 155)
    drawing.add(Rect(0, 0, 510, 155, fillColor=ALABASTER, strokeColor=BORDER_RULE, strokeWidth=0.6))
    drawing.add(String(14, 138, f"{col} — Sample Trend ({len(points)} samples)", fontSize=9.5, fontName="Helvetica-Bold", fillColor=OBSIDIAN))

    lp = LinePlot()
    lp.x = 45
    lp.y = 22
    lp.height = 104
    lp.width = 445
    lp.data = [points]
    lp.lines[0].strokeColor = accent_color
    lp.lines[0].strokeWidth = 2
    lp.xValueAxis.labels.fontSize = 7.5
    lp.yValueAxis.labels.fontSize = 7.5
    drawing.add(lp)
    return drawing


def generate_pdf_report(
    *,
    filename: str,
    username: str,
    upload_id: str,
    file_size: int,
    analysis: dict[str, Any],
) -> bytes:
    """Render an enhanced multi-chart vector PDF report using ReportLab."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=36,
        leftMargin=36,
        topMargin=28,
        bottomMargin=24,
    )

    styles = getSampleStyleSheet()
    heading_style = ParagraphStyle(
        "ChemHeading",
        parent=styles["Heading2"],
        fontSize=12,
        textColor=VERMILION,
        spaceBefore=12,
        spaceAfter=6,
        fontName="Helvetica-Bold",
        alignment=TA_LEFT,
    )
    note_style = ParagraphStyle(
        "ChemNote",
        parent=styles["Normal"],
        fontSize=8.5,
        textColor=SLATE_MUTED,
        alignment=TA_CENTER,
    )

    timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    elements: list[Any] = [
        _build_header_banner(filename, timestamp),
        Spacer(1, 0.16 * inch),
    ]

    summary_stats = analysis.get("summary_stats", {})
    total_cells = max(analysis["rows"] * analysis["columns"], 1)
    total_missing = sum(analysis.get("missing_values", {}).values())
    completeness = ((total_cells - total_missing) / total_cells) * 100

    meta_data = [
        ["Dataset File", filename, "Generated By", username],
        ["Rows × Columns", f"{analysis['rows']:,} × {analysis['columns']}", "Completeness", f"{completeness:.1f}% ({total_missing} missing)"],
        ["File Size", f"{file_size / 1024:.1f} KB", "Numeric Params", str(len(summary_stats))],
        ["Upload ID", upload_id[:24] + "...", "Report Engine", "Chemizer Vector PDF"],
    ]
    meta_table = Table(meta_data, colWidths=[1.2 * inch, 2.35 * inch, 1.2 * inch, 2.35 * inch])
    meta_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), ALABASTER),
                ("BACKGROUND", (2, 0), (2, -1), ALABASTER),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("GRID", (0, 0), (-1, -1), 0.5, BORDER_RULE),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    elements.append(meta_table)

    if summary_stats:
        elements.append(Paragraph("01 // STATISTICAL SUMMARY", heading_style))
        stat_rows = [["Parameter", "Count", "Mean", "Std Dev", "Min", "Q1", "Median", "Q3", "Max"]]
        for col, st in summary_stats.items():
            stat_rows.append(
                [
                    col[:20],
                    str(st.get("count", 0)),
                    f"{st.get('mean', 0):.2f}",
                    f"{st.get('std', 0):.2f}",
                    f"{st.get('min', 0):.2f}",
                    f"{st.get('25%', 0):.2f}",
                    f"{st.get('50%', 0):.2f}",
                    f"{st.get('75%', 0):.2f}",
                    f"{st.get('max', 0):.2f}",
                ]
            )
        stat_table = Table(
            stat_rows,
            colWidths=[1.5 * inch, 0.55 * inch, 0.72 * inch, 0.72 * inch, 0.72 * inch, 0.72 * inch, 0.72 * inch, 0.72 * inch, 0.73 * inch],
        )
        stat_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), OBSIDIAN),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 8),
                    ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, ALABASTER]),
                    ("GRID", (0, 0), (-1, -1), 0.5, BORDER_RULE),
                    ("TOPPADDING", (0, 0), (-1, -1), 4),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ]
            )
        )
        elements.append(stat_table)

        bar_drawing = _build_bar_chart_drawing(summary_stats)
        if bar_drawing:
            elements.append(Spacer(1, 0.18 * inch))
            elements.append(bar_drawing)

        # Render trend charts for ALL numeric parameters (up to 10)
        numeric_cols = list(summary_stats.keys())[:10]
        preview = analysis.get("data_preview", [])
        if numeric_cols and preview:
            elements.append(PageBreak())
            elements.append(Paragraph("02 // PARAMETER TREND VISUALIZATIONS (ALL NUMERIC COLUMNS)", heading_style))
            palette = [VERMILION, OBSIDIAN, colors.HexColor("#0D9488"), colors.HexColor("#2563EB"), colors.HexColor("#D97706")]
            charts_on_page = 0
            for idx, col in enumerate(numeric_cols):
                trend = _build_trend_drawing(preview, col, palette[idx % len(palette)])
                if trend:
                    if charts_on_page > 0 and charts_on_page % 3 == 0:
                        elements.append(PageBreak())
                        elements.append(Paragraph("02 // PARAMETER TREND VISUALIZATIONS (CONTINUED)", heading_style))
                    elements.append(trend)
                    elements.append(Spacer(1, 0.16 * inch))
                    charts_on_page += 1

        # Correlation Matrix
        corr_cols = numeric_cols[:6]
        if len(corr_cols) >= 2 and preview:
            elements.append(Paragraph("03 // PARAMETER CORRELATION MATRIX (PEARSON r)", heading_style))
            corr_rows = [["Parameter"] + [c[:11] for c in corr_cols]]
            for r_col in corr_cols:
                row_vals = [r_col[:16]]
                for c_col in corr_cols:
                    row_vals.append(f"{_pearson_corr(preview, r_col, c_col):.2f}")
                corr_rows.append(row_vals)
            col_w = (7.1 * inch) / (len(corr_cols) + 1)
            c_table = Table(corr_rows, colWidths=[col_w] * (len(corr_cols) + 1))
            c_table.setStyle(
                TableStyle(
                    [
                        ("BACKGROUND", (0, 0), (-1, 0), OBSIDIAN),
                        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                        ("FONTNAME", (0, 1), (0, -1), "Helvetica-Bold"),
                        ("FONTSIZE", (0, 0), (-1, -1), 8),
                        ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
                        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, ALABASTER]),
                        ("GRID", (0, 0), (-1, -1), 0.5, BORDER_RULE),
                        ("TOPPADDING", (0, 0), (-1, -1), 4),
                        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                    ]
                )
            )
            elements.append(c_table)

    preview = analysis.get("data_preview", [])
    col_names = analysis.get("column_names", [])[:7]
    if preview and col_names:
        elements.append(PageBreak())
        elements.append(Paragraph("04 // SAMPLE DATA PREVIEW (FIRST 15 ROWS)", heading_style))
        preview_rows = [[c[:13] for c in col_names]]
        for r in preview[:15]:
            preview_rows.append([str(r.get(c, ""))[:15] for c in col_names])
        col_w = (7.1 * inch) / len(col_names)
        p_table = Table(preview_rows, colWidths=[col_w] * len(col_names))
        p_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), OBSIDIAN),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 7.5),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, ALABASTER]),
                    ("GRID", (0, 0), (-1, -1), 0.5, BORDER_RULE),
                    ("TOPPADDING", (0, 0), (-1, -1), 4),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ]
            )
        )
        elements.append(p_table)

    elements.append(Spacer(1, 0.25 * inch))
    elements.append(Paragraph(f"Chemizer Analytics • Equipment Audit Report • {timestamp}", note_style))

    doc.build(elements)
    pdf_bytes = buffer.getvalue()
    buffer.close()
    return pdf_bytes
