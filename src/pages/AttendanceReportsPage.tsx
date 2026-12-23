import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, FileSpreadsheet, FileText } from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { apiFetch } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/ui/Button';
import { PageLoader, EmptyState } from '../components/ui/Spinner';

type ReportType = 'daily' | 'weekly' | 'monthly' | 'employee' | 'department' | 'late' | 'hours';

export const AttendanceReportsPage: React.FC = () => {
  const { showToast } = useToast();

  const [reportType, setReportType] = useState<ReportType>('monthly');
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  });
  const [endDate, setEndDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [department, setDepartment] = useState('');
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        type: reportType,
        startDate,
        endDate,
      });
      if (department) params.set('department', department);
      const res = await apiFetch<{ rows: Array<Record<string, unknown>> }>(
        `/attendance/reports?${params.toString()}`
      );
      setRows(res.rows);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to generate report', 'error');
    } finally {
      setLoading(false);
    }
  }, [reportType, startDate, endDate, department, showToast]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const formatRowsForExport = () => {
    if (reportType === 'employee' || reportType === 'hours') {
      return rows.map((r) => ({
        'Emp ID': String(r.employeeCode || ''),
        Name: String(r.name || ''),
        Department: String(r.department || ''),
        'Present Days': Number(r.presentDays || 0),
        'Late Days': Number(r.lateDays || 0),
        'Half Days': Number(r.halfDays || 0),
        'Working Hours': Number(r.workingHours || 0),
      }));
    }
    if (reportType === 'department') {
      return rows.map((r) => ({
        Department: String(r.department || ''),
        'Total Records': Number(r.totalRecords || 0),
        'Present Count': Number(r.presentCount || 0),
        'Late Count': Number(r.lateCount || 0),
        'Avg Hours/Day': Number(r.avgHoursPerDay || 0),
      }));
    }
    return rows.map((r) => ({
      Date: String(r.date || ''),
      'Emp ID': String(r.employeeCode || ''),
      Name: String(r.name || ''),
      Department: String(r.department || ''),
      Status: String(r.status || ''),
      Mode: String(r.workMode || ''),
      'Hours Worked': Number(r.workingHours || 0),
      'Late (min)': Number(r.lateMinutes || 0),
    }));
  };

  const exportExcel = () => {
    const formatted = formatRowsForExport();
    if (formatted.length === 0) {
      showToast('No data to export', 'error');
      return;
    }
    const ws = XLSX.utils.json_to_sheet(formatted);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Attendance Report');
    XLSX.writeFile(wb, `skybridge_attendance_${reportType}_${startDate}_to_${endDate}.xlsx`);
    showToast('Exported Excel report');
  };

  const exportPDF = () => {
    const formatted = formatRowsForExport();
    if (formatted.length === 0) {
      showToast('No data to export', 'error');
      return;
    }
    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.text(`SKYBRIDGE EAGLE — ${reportType.toUpperCase()} Attendance Report`, 14, 16);
    doc.setFontSize(9);
    doc.text(`Period: ${startDate} to ${endDate}`, 14, 22);

    const headers = Object.keys(formatted[0]);
    const body = formatted.map((row) => headers.map((h) => String(row[h as keyof typeof row] ?? '')));

    autoTable(doc, {
      head: [headers],
      body,
      startY: 28,
      styles: { fontSize: 8 },
      headStyles: { fillColor: [37, 99, 235] },
    });
    doc.save(`skybridge_attendance_${reportType}_${startDate}_to_${endDate}.pdf`);
    showToast('Exported PDF report');
  };

  const formattedRows = formatRowsForExport();
  const columns = formattedRows.length > 0 ? Object.keys(formattedRows[0]) : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Attendance Reports &amp; Analytics
          </h1>
          <p className="text-sm text-slate-500">
            Generate daily, weekly, monthly, employee, department, late coming, and hours reports.
          </p>
        </div>

        <div className="flex gap-2">
          <Button variant="secondary" onClick={exportExcel} disabled={formattedRows.length === 0}>
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" /> Export Excel
          </Button>
          <Button variant="secondary" onClick={exportPDF} disabled={formattedRows.length === 0}>
            <FileText className="w-4 h-4 text-rose-600" /> Export PDF
          </Button>
        </div>
      </div>

      {/* Report Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Report Type</label>
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value as ReportType)}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
          >
            <option value="daily">Daily Attendance</option>
            <option value="weekly">Weekly Attendance</option>
            <option value="monthly">Monthly Attendance</option>
            <option value="employee">Employee-wise Summary</option>
            <option value="department">Department-wise Summary</option>
            <option value="late">Late Coming Report</option>
            <option value="hours">Working Hours Report</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Start Date</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">End Date</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Department</label>
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
          >
            <option value="">All Departments</option>
            <option value="Executive">Executive</option>
            <option value="Operations">Operations</option>
            <option value="Engineering">Engineering</option>
            <option value="Design">Design</option>
          </select>
        </div>
      </div>

      {/* Report Table */}
      {loading ? (
        <PageLoader label="Generating report..." />
      ) : formattedRows.length === 0 ? (
        <EmptyState
          icon={<BarChart3 className="w-6 h-6" />}
          title="No attendance records in this range"
          description="Try selecting a wider date range or another report type."
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  {columns.map((col) => (
                    <th key={col} className="px-4 py-3">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {formattedRows.map((row, i) => (
                  <tr key={i} className="hover:bg-slate-50/70">
                    {columns.map((col) => (
                      <td key={col} className="px-4 py-3 text-xs text-slate-700">
                        {String(row[col as keyof typeof row] ?? '—')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
