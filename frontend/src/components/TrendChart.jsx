import React from 'react';
import { Bar } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip } from 'chart.js';
import { formatINR, compactINR } from '../utils/format';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

// Bar chart in the same look as the month charts. series: [{ label, data, color }]
export default function TrendChart({ title, labels, series, height = 130, highlight = -1, note }) {
  const empty = series.every((s) => s.data.every((v) => !v));
  const data = {
    labels,
    datasets: series.map((s) => ({
      label: s.label,
      data: s.data,
      backgroundColor: s.data.map((_, i) => (highlight < 0 || highlight === i ? s.color : `${s.color}88`)),
      borderRadius: 5,
      maxBarThickness: 16
    }))
  };
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: { label: (ctx) => `${ctx.dataset.label}: ${formatINR(ctx.parsed.y)}` },
        bodyFont: { size: 9 },
        titleFont: { size: 9 }
      }
    },
    scales: {
      x: { ticks: { font: { size: 7.5 }, color: '#7c88a3', autoSkip: true, maxRotation: 0 }, grid: { display: false } },
      y: {
        ticks: { font: { size: 7.5 }, color: '#7c88a3', callback: (v) => compactINR(v).replace('₹', '') },
        grid: { color: 'rgba(124,136,163,0.1)' }
      }
    }
  };

  return (
    <div className="card">
      <div className="bottom-card-head" style={{ marginBottom: 6 }}>
        <p className="bottom-card-title">{title}</p>
        {series.length > 1 && (
          <span className="sp-legend">
            {series.map((s) => (
              <span key={s.label}>
                <i style={{ background: s.color }} />
                {s.label}
              </span>
            ))}
          </span>
        )}
      </div>
      {empty ? (
        <p style={{ fontSize: 9.5, color: 'var(--text-muted)' }}>{note || 'Nothing logged for this period yet.'}</p>
      ) : (
        <div style={{ height }}>
          <Bar data={data} options={options} />
        </div>
      )}
    </div>
  );
}
