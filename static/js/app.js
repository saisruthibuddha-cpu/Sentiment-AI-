let distributionChart = null;
let volumeChart = null;

const fileInput = document.getElementById('csvFile');
const dropZone = document.getElementById('dropZone');

// Chart.js Center Text Plugin
const centerTextPlugin = {
    id: 'centerText',
    afterDraw: (chart) => {
        if (chart.config.type !== 'doughnut') return;
        const { ctx, chartArea: { top, bottom, left, right, width, height } } = chart;
        ctx.save();
        const stats = chart.config.data.datasets[0].data;
        const total = stats.reduce((a, b) => a + b, 0);
        const positive = stats[0];
        const percent = total > 0 ? ((positive / total) * 100).toFixed(0) + '%' : '0%';

        ctx.font = 'bold 2.5rem Inter';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#f8fafc';
        ctx.shadowBlur = 15;
        ctx.shadowColor = 'rgba(255, 255, 255, 0.2)';
        ctx.fillText(percent, width / 2, height / 2 + top - 10);

        ctx.font = '600 0.85rem Inter';
        ctx.fillStyle = '#94a3b8';
        ctx.shadowBlur = 0;
        ctx.fillText('POSITIVE PULSE', width / 2, height / 2 + top + 35);
        ctx.restore();
    }
};
Chart.register(centerTextPlugin);

// Event Listeners
fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
        handleFileSelect(e.target.files[0]);
    }
});

['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, e => {
        e.preventDefault();
        e.stopPropagation();
        if (eventName === 'dragover') dropZone.style.background = 'rgba(99, 102, 241, 0.1)';
        if (eventName === 'dragleave') dropZone.style.background = 'var(--glass)';
    });
});

dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    e.stopPropagation();
    dropZone.style.background = 'var(--glass)';
    const dt = e.dataTransfer;
    const file = dt.files[0];
    if (file && file.name.endsWith('.csv')) {
        fileInput.files = dt.files;
        handleFileSelect(file);
    } else {
        alert("Please upload a valid CSV file.");
    }
});

function handleFileSelect(file) {
    dropZone.querySelector('h3').innerText = file.name;
    dropZone.querySelector('p').innerText = "AI Analysis Ready";
    dropZone.style.borderColor = "var(--primary)";
    dropZone.style.boxShadow = "0 0 20px rgba(99, 102, 241, 0.2)";
}

async function uploadFile() {
    const file = fileInput.files[0];
    if (!file) {
        alert("Select a CSV file first.");
        return;
    }

    const formData = new FormData();
    formData.append('file', file);

    document.getElementById('loading').style.display = 'block';
    document.getElementById('resultsArea').style.display = 'none';
    document.getElementById('statsGrid').style.display = 'none';
    document.getElementById('headerStats').style.display = 'none';
    document.getElementById('analyzeBtn').disabled = true;

    try {
        const response = await fetch('/upload', { method: 'POST', body: formData });
        const data = await response.json();
        if (data.error) throw new Error(data.error);

        setTimeout(() => {
            processAndDisplayResults(data.results, data.download_url);
        }, 800);
    } catch (err) {
        alert("Analysis Error: " + err.message);
    } finally {
        document.getElementById('loading').style.display = 'none';
        document.getElementById('analyzeBtn').disabled = false;
    }
}

function processAndDisplayResults(results, downloadUrl) {
    const tbody = document.querySelector('#resultsTable tbody');
    const downloadBtn = document.getElementById('downloadBtn');

    tbody.innerHTML = '';
    downloadBtn.href = downloadUrl;

    const stats = { total: results.length, positive: 0, negative: 0, neutral: 0 };

    results.forEach(res => {
        const label = res.sentiment.toUpperCase();
        if (label.includes('POSITIVE')) stats.positive++;
        else if (label.includes('NEGATIVE')) stats.negative++;
        else stats.neutral++;

        const tr = document.createElement('tr');
        tr.style.opacity = '0';
        const pillClass = label.includes('POSITIVE') ? 'pill-pos' : (label.includes('NEGATIVE') ? 'pill-neg' : 'pill-neu');

        tr.innerHTML = `
            <td style="font-weight: 500">${res.text}</td>
            <td><span class="label-pill ${pillClass}">${label}</span></td>
            <td style="font-weight: 800">${(res.confidence * 100).toFixed(1)}%</td>
        `;
        tbody.appendChild(tr);
    });

    // Animate table rows entry
    const rows = tbody.querySelectorAll('tr');
    rows.forEach((row, idx) => {
        setTimeout(() => {
            row.style.opacity = '1';
            row.classList.add('fadeIn');
        }, idx * 50);
    });

    document.getElementById('statsGrid').style.display = 'grid';
    document.getElementById('statsGrid').classList.add('fadeIn');

    setTimeout(() => {
        document.getElementById('resultsArea').style.display = 'grid';
        document.getElementById('resultsArea').classList.add('fadeIn');
        document.getElementById('headerStats').style.display = 'block';
        updateStatsDisplay(stats);
        updateCharts(stats);
    }, 300);
}

function updateStatsDisplay(stats) {
    animateValue('statTotal', 0, stats.total, 1200);
    const posPercent = stats.total > 0 ? ((stats.positive / stats.total) * 100).toFixed(1) : 0;
    const negPercent = stats.total > 0 ? ((stats.negative / stats.total) * 100).toFixed(1) : 0;

    document.getElementById('statPos').innerText = `${posPercent}%`;
    document.getElementById('statNeg').innerText = `${negPercent}%`;

    const pulse = document.getElementById('overallPulse');
    pulse.innerText = stats.positive >= stats.negative ? "Optimistic Trend" : "Cautionary Trend";
    pulse.className = `label-pill ${stats.positive >= stats.negative ? 'pill-pos' : 'pill-neg'} fadeIn`;
}

function animateValue(id, start, end, duration) {
    const obj = document.getElementById(id);
    let startTimestamp = null;
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        obj.innerText = Math.floor(progress * (end - start) + start);
        if (progress < 1) window.requestAnimationFrame(step);
    };
    window.requestAnimationFrame(step);
}

function updateCharts(stats) {
    const distCtx = document.getElementById('distributionChart').getContext('2d');
    const volCtx = document.getElementById('volumeChart').getContext('2d');

    if (distributionChart) distributionChart.destroy();
    if (volumeChart) volumeChart.destroy();

    // Gradients
    const posGrad = distCtx.createLinearGradient(0, 0, 0, 400);
    posGrad.addColorStop(0, '#22c55e');
    posGrad.addColorStop(1, '#15803d');

    const negGrad = distCtx.createLinearGradient(0, 0, 0, 400);
    negGrad.addColorStop(0, '#ef4444');
    negGrad.addColorStop(1, '#b91c1c');

    const neuGrad = distCtx.createLinearGradient(0, 0, 0, 400);
    neuGrad.addColorStop(0, '#64748b');
    neuGrad.addColorStop(1, '#334155');

    const commonOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                position: 'bottom',
                labels: { color: '#94a3b8', font: { family: 'Inter', size: 13, weight: '500' }, padding: 30 }
            },
            tooltip: {
                backgroundColor: 'rgba(15, 23, 42, 0.9)',
                titleFont: { size: 14, weight: 'bold' },
                bodyFont: { size: 13 },
                padding: 12,
                cornerRadius: 8,
                displayColors: true
            }
        }
    };

    distributionChart = new Chart(distCtx, {
        type: 'doughnut',
        data: {
            labels: ['Positive', 'Negative', 'Neutral'],
            datasets: [{
                data: [stats.positive, stats.negative, stats.neutral],
                backgroundColor: [posGrad, negGrad, neuGrad],
                hoverBackgroundColor: ['#4ade80', '#f87171', '#94a3b8'],
                borderWidth: 0,
                spacing: 12,
                cutout: '80%',
                borderRadius: 20
            }]
        },
        options: {
            ...commonOptions,
            layout: { padding: 20 },
            animation: { animateRotate: true, duration: 2500, easing: 'easeOutQuart' }
        }
    });

    volumeChart = new Chart(volCtx, {
        type: 'bar',
        data: {
            labels: ['Positive', 'Negative', 'Neutral'],
            datasets: [{
                data: [stats.positive, stats.negative, stats.neutral],
                backgroundColor: [posGrad, negGrad, neuGrad],
                borderRadius: 15,
                borderSkipped: false,
                barThickness: 55,
                maxBarThickness: 70
            }]
        },
        options: {
            ...commonOptions,
            layout: { padding: { top: 30, bottom: 10, left: 10, right: 10 } },
            plugins: { ...commonOptions.plugins, legend: { display: false } },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: { color: 'rgba(255,255,255,0.05)', drawBorder: false },
                    ticks: { color: '#64748b', font: { size: 12 }, padding: 10 }
                },
                x: {
                    grid: { display: false },
                    ticks: { color: '#94a3b8', font: { size: 13, weight: '700' }, padding: 10 }
                }
            },
            animation: { duration: 2000, easing: 'easeOutBounce' }
        }
    });
}
