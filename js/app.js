window.onerror = function(msg, url, line, col, error) {
    console.error("Error: " + msg + "\nLine: " + line);
};

// Generic Parsing Engine
let environmentalData = [];



let bodChartInstance = null;

// DOM Elements
const typeFilter = document.getElementById('typeFilter');
const parameterFilter = document.getElementById('parameterFilter');
const locationFilter = document.getElementById('locationFilter');
const samplingPointFilter = document.getElementById('samplingPointFilter');
const startDateFilter = document.getElementById('startDateFilter');
const endDateFilter = document.getElementById('endDateFilter');
const dataTableBody = document.querySelector('#dataTable tbody');

const kpiTotal = document.getElementById('kpi-total');
const kpiAvg = document.getElementById('kpi-avg');
const kpiMax = document.getElementById('kpi-max');
const kpiStd = document.getElementById('kpi-std');

const kpiAvgLabel = document.getElementById('kpi-avg-label');
const kpiMaxLabel = document.getElementById('kpi-max-label');
const kpiStdLabel = document.getElementById('kpi-std-label');
const chartTitle = document.getElementById('chart-title');
const thResult = document.getElementById('th-result');
const thStandard = document.getElementById('th-standard');

// Initialization
function init() {
    // --- LOGIN SYSTEM ---
    const loginScreen = document.getElementById('loginScreen');
    const dashboardContainer = document.getElementById('dashboardContainer');
    const loginBtn = document.getElementById('loginBtn');
    const loginUser = document.getElementById('loginUser');
    const loginPass = document.getElementById('loginPass');
    const loginError = document.getElementById('loginError');

    // Check if already logged in
    if (sessionStorage.getItem('agc_env_logged_in') === 'true') {
        if (loginScreen) loginScreen.style.display = 'none';
        if (dashboardContainer) dashboardContainer.style.display = 'flex'; // Grid display for app-container
    }

    if (loginBtn) {
        loginBtn.addEventListener('click', () => {
            const u = loginUser.value.trim();
            const p = loginPass.value.trim();
            
            if (u === 'EHS2' && p === 'agc!@2026') {
                sessionStorage.setItem('agc_env_logged_in', 'true');
                loginError.style.display = 'none';
                
                // Animate fade out
                loginScreen.style.opacity = '0';
                loginScreen.style.transition = 'opacity 0.4s ease';
                setTimeout(() => {
                    loginScreen.style.display = 'none';
                    dashboardContainer.style.display = 'flex';
                }, 400);
            } else {
                loginError.style.display = 'block';
                // Shake effect
                const box = document.querySelector('.login-box');
                box.style.transform = 'translateX(-10px)';
                setTimeout(() => box.style.transform = 'translateX(10px)', 50);
                setTimeout(() => box.style.transform = 'translateX(-10px)', 100);
                setTimeout(() => box.style.transform = 'translateX(10px)', 150);
                setTimeout(() => box.style.transform = 'translateX(0)', 200);
            }
        });
        
        // Allow pressing Enter to login
        loginPass.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') loginBtn.click();
        });
        loginUser.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') loginPass.focus();
        });
    }

    // Global Logout Button
    const globalLogoutBtn = document.getElementById('globalLogoutBtn');
    if (globalLogoutBtn) {
        globalLogoutBtn.addEventListener('click', () => {
            sessionStorage.removeItem('agc_env_logged_in');
            location.reload();
        });
    }
}

// --- DROPDOWN & FILTER LOGIC ---
function updateDropdowns(typeChanged, paramChanged, locChanged) {
    if (!typeFilter || !parameterFilter || !locationFilter || !samplingPointFilter) return;

    const type = typeFilter.value;
    const typeData = environmentalData.filter(d => d.Type === type);

    if (typeChanged) {
        const currentParam = parameterFilter.value;
        const params = [...new Set(typeData.map(d => d.Parameter).filter(Boolean))].sort();
        parameterFilter.innerHTML = '';
        params.forEach(p => {
            const option = document.createElement('option');
            option.value = p;
            option.textContent = p;
            parameterFilter.appendChild(option);
        });
        if (params.includes(currentParam)) parameterFilter.value = currentParam;
    }

    const param = parameterFilter.value;
    const paramData = typeData.filter(d => d.Parameter === param);

    if (typeChanged || paramChanged) {
        const currentLoc = locationFilter.value;
        const locations = [...new Set(paramData.map(d => d.Location).filter(Boolean))].sort();
        locationFilter.innerHTML = '';
        locations.forEach(loc => {
            const option = document.createElement('option');
            option.value = loc;
            option.textContent = loc;
            locationFilter.appendChild(option);
        });
        if (locations.includes(currentLoc)) locationFilter.value = currentLoc;
    }

    const loc = locationFilter.value;
    const locData = paramData.filter(d => d.Location === loc);

    if (typeChanged || paramChanged || locChanged) {
        const currentSP = samplingPointFilter.value;
        let samplingPoints = [...new Set(locData.map(d => d['Samping Point']).filter(Boolean))].sort();

        // Enforce specific naming rules
        if (type.toLowerCase().includes('wastewater')) {
            if (loc === 'MTP3') samplingPoints = ['Final Check Pit (MTP3)'];
            if (loc === 'MTP2') samplingPoints = ['Final Check Pit (PU-5008)', 'EIE-WHA (MTP2)'];
            if (loc === 'MTP4') samplingPoints = ['EIE-WHA (MTP4)'];
        }

        samplingPointFilter.innerHTML = '';
        samplingPoints.forEach(sp => {
            const option = document.createElement('option');
            option.value = sp;
            option.textContent = sp;
            samplingPointFilter.appendChild(option);
        });
        if (samplingPoints.includes(currentSP)) samplingPointFilter.value = currentSP;
    }
}

function updateDashboard() {
    const selectedType = typeFilter ? typeFilter.value : '';
    const selectedParam = parameterFilter ? parameterFilter.value : '';
    const selectedLocation = locationFilter ? locationFilter.value : '';
    const selectedSP = samplingPointFilter ? samplingPointFilter.value : '';
    
    let startD = new Date("1900-01-01");
    let endD = new Date("2100-01-01");
    let filteredData = environmentalData.filter(d => {
        const typeMatch = d.Type === selectedType;
        const paramMatch = d.Parameter === selectedParam;
        const locMatch = d.Location === selectedLocation;
        const spMatch = d['Samping Point'] === selectedSP;
        return typeMatch && paramMatch && locMatch && spMatch;
    });

    const endDateFilter = document.getElementById('endDateFilter');
    if (startDateFilter && endDateFilter && startDateFilter.value && endDateFilter.value) {
        const start = new Date(startDateFilter.value);
        const end = new Date(endDateFilter.value);
        end.setHours(23, 59, 59, 999);
        filteredData = filteredData.filter(d => d.DateObj >= start && d.DateObj <= end);
    }

    filteredData.sort((a, b) => a.DateObj - b.DateObj);

    // Time Machine Replay Slice
    const playbackSlider = document.getElementById('playbackSlider');
    if (playbackSlider && !playbackSlider.disabled) {
        const uniqueDates = [...new Set(filteredData.map(d => d.DateObj.getTime()))].sort((a,b) => a - b);
        if (uniqueDates.length > 0) {
            playbackSlider.max = uniqueDates.length - 1;
            // If the value is somehow higher than max due to a new filter, clamp it
            if (parseInt(playbackSlider.value) > uniqueDates.length - 1) playbackSlider.value = uniqueDates.length - 1;
            const cutoffTime = uniqueDates[playbackSlider.value];
            filteredData = filteredData.filter(d => d.DateObj.getTime() <= cutoffTime);
            document.getElementById('playbackDate').textContent = new Date(cutoffTime).toISOString().split('T')[0];
        }
    } else if (playbackSlider) {
        document.getElementById('playbackDate').textContent = "Timeline";
    }

    window.currentFilteredData = filteredData; // Save for Export

    // Update labels
    let unit = filteredData.length > 0 ? filteredData[0].Unit : '';
    if (kpiAvgLabel) kpiAvgLabel.innerHTML = `Average <span class="unit">${unit}</span>`;
    if (kpiMaxLabel) kpiMaxLabel.innerHTML = `Extreme <span class="unit">${unit}</span>`;
    if (kpiStdLabel) kpiStdLabel.innerHTML = `Latest Standard <span class="unit">${unit}</span>`;
    if (thResult) thResult.textContent = `Result ${unit}`;
    if (thStandard) thStandard.textContent = `Standards`;

    updateKPIs(filteredData, selectedParam);
    updateChart(filteredData, selectedParam);
    updateTable(filteredData, selectedParam);
    if (typeof updateMap === 'function') updateMap(filteredData);
    if (typeof generateAISummary === 'function') generateAISummary(filteredData, selectedParam);
}

function generateAISummary(data, param) {
    const aiText = document.getElementById('aiInsightsText');
    const aiPanel = document.getElementById('aiInsightsPanel');
    if (!aiText || !aiPanel) return;

    if (!data || data.length === 0) {
        aiPanel.style.display = 'none';
        return;
    }

    aiPanel.style.display = 'flex';

    const latestDate = data[data.length - 1].DateObj;
    const thirtyDaysAgo = new Date(latestDate);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const sixtyDaysAgo = new Date(thirtyDaysAgo);
    sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 30);

    const recentData = data.filter(d => d.DateObj >= thirtyDaysAgo);
    const oldData = data.filter(d => d.DateObj >= sixtyDaysAgo && d.DateObj < thirtyDaysAgo);

    let recentAvg = recentData.length ? recentData.reduce((sum, d) => sum + d.Result, 0) / recentData.length : 0;
    let oldAvg = oldData.length ? oldData.reduce((sum, d) => sum + d.Result, 0) / oldData.length : 0;

    let trend = 'stable';
    if (recentAvg > oldAvg * 1.1) trend = 'increasing';
    else if (recentAvg < oldAvg * 0.9) trend = 'decreasing';

    let violations = data.filter(d => {
        let isV = false;
        if(d.Standards) {
            Object.entries(d.Standards).forEach(([k, v]) => {
                if(k.toLowerCase().includes('min')) { if(d.Result < v) isV=true; }
                else { if(d.Result > v) isV=true; }
            });
        }
        return isV;
    });

    let msg = `<strong>AI Analysis for ${param}:</strong> The data trend is currently <strong>${trend}</strong>. `;
    if (violations.length > 0) {
        msg += `<span style="color:var(--accent-red)">Detected ${violations.length} threshold violations historically.</span> `;
        msg += `Immediate attention may be required if the trend continues.`;
    } else {
        msg += `<span style="color:var(--accent-green)">All readings are well within acceptable limits.</span> `;
        msg += `System is operating normally.`;
    }

    aiText.innerHTML = msg;
}

function animateValue(obj, start, end, duration, isFloat = false) {
    if (!obj) return;
    let startTimestamp = null;
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        const easeProgress = 1 - Math.pow(1 - progress, 4); // easeOutQuart
        const current = easeProgress * (end - start) + start;
        obj.textContent = isFloat ? current.toFixed(2) : Math.floor(current).toLocaleString();
        if (progress < 1) {
            window.requestAnimationFrame(step);
        } else {
            obj.textContent = isFloat ? end.toFixed(2) : end.toLocaleString();
        }
    };
    window.requestAnimationFrame(step);
}

function updateKPIs(data, param) {
    if (!kpiTotal) return;
    
    if (data.length === 0) {
        kpiTotal.textContent = '0';
        kpiAvg.textContent = '0.0';
        kpiMax.textContent = '0.0';
        kpiStd.textContent = '--';
        return;
    }

    animateValue(kpiTotal, 0, data.length, 1000, false);

    const sum = data.reduce((acc, curr) => acc + curr.Result, 0);
    const avg = sum / data.length;
    animateValue(kpiAvg, 0, avg, 1200, true);

    const max = Math.max(...data.map(d => d.Result));
    animateValue(kpiMax, 0, max, 1400, true);

    let latestStandard = '--';
    const latestRow = data[data.length - 1];
    if (latestRow && latestRow.Standards) {
        const stdEntries = Object.entries(latestRow.Standards);
        if (stdEntries.length > 0) {
            latestStandard = stdEntries.map(([k, v]) => {
                const shortName = k.replace(/Standard/gi, '').replace(/[()]/g, '').trim();
                return `${shortName}: ${v}`;
            }).join(' / ');
        }
    }
    kpiStd.textContent = latestStandard;
}

function updateChart(data, param) {
    try {
        const ctx = document.getElementById('bodChart');
        if (!ctx) return;

    const datasets = [];
    const groupedData = {};
    const standardsMap = {};
    const allTimeKeys = new Set();
    
    const formatDateStr = (ts) => {
        const d = new Date(ts);
        const day = d.getDate().toString().padStart(2, '0');
        const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
        return `${day} ${months[d.getMonth()]} ${d.getFullYear()}`;
    };

    data.forEach(row => {
        const key = `${row.Location} - ${row['Samping Point']}`;
        if (!groupedData[key]) groupedData[key] = [];
        const t = row.DateObj.getTime();
        allTimeKeys.add(t);
        groupedData[key].push({ x: formatDateStr(t), y: row.Result, timeKey: t });
        
        // Track standards over time
        if (row.Standards) {
            Object.entries(row.Standards).forEach(([k, v]) => {
                if (!standardsMap[k]) standardsMap[k] = [];
                standardsMap[k].push({ x: formatDateStr(t), y: v, timeKey: t });
            });
        }
    });

    const colorPalette = ['#0ea5e9', '#10b981', '#8b5cf6', '#f59e0b', '#f43f5e'];
    let colorIndex = 0;
    
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const rootCauses = JSON.parse(localStorage.getItem('env_rca') || '{}');
    
    for (const [key, values] of Object.entries(groupedData)) {
        const color = colorPalette[colorIndex % colorPalette.length];
        
        // Gradient
        const gradient = ctx.getContext('2d').createLinearGradient(0, 0, 0, 400);
        gradient.addColorStop(0, color + '33');
        gradient.addColorStop(1, color + '00');
        
        const pointBgColors = [];
        const pointRadii = [];
        const pointHoverRadii = [];
        const pointStyles = [];

        values.forEach(v => {
            const timeKey = v.timeKey;
            const rcaKey = `${key}_${param}_${timeKey}`;
            if (rootCauses[rcaKey]) {
                pointBgColors.push('#f43f5e'); // Red indicator
                pointRadii.push(7);
                pointHoverRadii.push(9);
                pointStyles.push('triangle');
            } else {
                pointBgColors.push(isDark ? '#131b2c' : '#ffffff');
                pointRadii.push(4);
                pointHoverRadii.push(6);
                pointStyles.push('circle');
            }
        });
        
        colorIndex++;
        
        datasets.push({
            label: key,
            data: values,
            borderColor: color,
            backgroundColor: gradient,
            borderWidth: 2,
            pointBackgroundColor: pointBgColors,
            pointBorderColor: color,
            pointBorderWidth: 2,
            pointRadius: pointRadii,
            pointHoverRadius: pointHoverRadii,
            pointStyle: pointStyles,
            tension: 0.3,
            spanGaps: true,
            fill: true
        });
    }

    // Add Standards as Datasets
    const stdColors = ['#ef4444', '#f97316', '#eab308'];
    let stdIdx = 0;
    for (const [stdName, stdData] of Object.entries(standardsMap)) {
        stdData.sort((a, b) => a.timeKey - b.timeKey); // Ensure chronological order
        
        const shortName = stdName.replace(/Standard/gi, '').replace(/[()]/g, '').trim();
        const stdLabelName = shortName + ' Limit';
        
        // Deduplicate standard data points to make rendering efficient and lines straight
        const optimizedStdData = [];
        const warningStdData = []; // 80% limit data
        if (stdData.length > 0) {
            optimizedStdData.push(stdData[0]);
            warningStdData.push({ x: stdData[0].x, y: stdData[0].y * 0.8, timeKey: stdData[0].timeKey });
            
            for(let i=1; i<stdData.length-1; i++) {
                if(stdData[i].y !== stdData[i-1].y || stdData[i].y !== stdData[i+1].y) {
                    optimizedStdData.push(stdData[i]);
                    warningStdData.push({ x: stdData[i].x, y: stdData[i].y * 0.8, timeKey: stdData[i].timeKey });
                }
            }
            if (stdData.length > 1) {
                optimizedStdData.push(stdData[stdData.length-1]);
                warningStdData.push({ x: stdData[stdData.length-1].x, y: stdData[stdData.length-1].y * 0.8, timeKey: stdData[stdData.length-1].timeKey });
            }
        }

        const currentStdVal = optimizedStdData.length > 0 ? optimizedStdData[optimizedStdData.length - 1].y : '';

        // 1. Standard Limit Line
        datasets.push({
            label: `${stdLabelName} (${currentStdVal})`,
            data: optimizedStdData,
            borderColor: stdColors[stdIdx % stdColors.length],
            borderWidth: 2,
            borderDash: [5, 5],
            pointRadius: 0,
            pointHoverRadius: 0,
            fill: false,
            tension: 0,
            spanGaps: true
        });
        
        stdIdx++;
    }

    // AI Predictive Forecast (Statistical Linear Regression with 95% Prediction Interval)
    if (data.length > 2 && window.isAIPredictiveEnabled !== false) {
        const minTime = data[0].DateObj.getTime();
        const xVals = data.map(d => (d.DateObj.getTime() - minTime) / (1000 * 60 * 60 * 24)); // Normalize to days
        const yVals = data.map(d => d.Result);
        
        const n = data.length;
        const sumX = xVals.reduce((a, b) => a + b, 0);
        const sumY = yVals.reduce((a, b) => a + b, 0);
        const sumXY = xVals.reduce((a, b, i) => a + b * yVals[i], 0);
        const sumX2 = xVals.reduce((a, b) => a + b * b, 0);
        
        const meanX = sumX / n;
        const SSx = sumX2 - n * meanX * meanX;

        const denominator = (n * sumX2 - sumX * sumX);
        if (denominator !== 0 && SSx > 0) {
            const slope = (n * sumXY - sumX * sumY) / denominator;
            const intercept = (sumY - slope * sumX) / n;

            // Calculate Standard Error of the Estimate (Se)
            let SSres = 0;
            for (let i = 0; i < n; i++) {
                const predictedY = slope * xVals[i] + intercept;
                SSres += Math.pow(yVals[i] - predictedY, 2);
            }
            const Se = Math.sqrt(SSres / Math.max(1, n - 2));

            const latestTime = data[data.length - 1].DateObj.getTime();
            const latestX = (latestTime - minTime) / (1000 * 60 * 60 * 24);
            
            const forecastData = [];
            const upperData = [];
            const lowerData = [];
            
            // t-value for 95% confidence (approx 2.0 for reasonable sample sizes)
            const tValue = 2.0;

            // Start point (Latest data point)
            const startY = slope * latestX + intercept;
            const startMOE = tValue * Se * Math.sqrt(1 + 1/n + Math.pow(latestX - meanX, 2) / SSx);
            forecastData.push({ x: formatDateStr(latestTime), y: startY, timeKey: latestTime });
            upperData.push({ x: formatDateStr(latestTime), y: startY + startMOE, timeKey: latestTime });
            lowerData.push({ x: formatDateStr(latestTime), y: Math.max(0, startY - startMOE), timeKey: latestTime });
            allTimeKeys.add(latestTime);
            
            // Predict roughly 3 months ahead
            for (let i = 1; i <= 3; i++) { 
                const futureX = latestX + (i * 30);
                const futureTime = latestTime + (i * 30 * 24 * 60 * 60 * 1000);
                const predictedY = slope * futureX + intercept;
                
                // Margin of Error calculation for Prediction Interval
                const marginOfError = tValue * Se * Math.sqrt(1 + 1/n + Math.pow(futureX - meanX, 2) / SSx);
                
                forecastData.push({ x: formatDateStr(futureTime), y: predictedY, timeKey: futureTime });
                upperData.push({ x: formatDateStr(futureTime), y: predictedY + marginOfError, timeKey: futureTime });
                lowerData.push({ x: formatDateStr(futureTime), y: Math.max(0, predictedY - marginOfError), timeKey: futureTime });
                allTimeKeys.add(futureTime);
            }

            // 1. Upper Bound (Invisible line, used for filling)
            datasets.push({
                label: 'Forecast Upper Bound (95% PI)',
                data: upperData,
                borderColor: 'rgba(147, 51, 234, 0)',
                backgroundColor: 'rgba(147, 51, 234, 0.1)',
                borderWidth: 0,
                pointRadius: 0,
                pointHoverRadius: 0,
                fill: false,
                tension: 0
            });

            // 2. Lower Bound (Fills space to the Upper Bound)
            datasets.push({
                label: 'Forecast Lower Bound (95% PI)',
                data: lowerData,
                borderColor: 'rgba(147, 51, 234, 0)',
                backgroundColor: 'rgba(147, 51, 234, 0.1)',
                borderWidth: 0,
                pointRadius: 0,
                pointHoverRadius: 0,
                fill: '-1', // Fill to the previous dataset (Upper Bound)
                tension: 0
            });

            // 3. Main Forecast Line
            datasets.push({
                label: 'AI Forecast (Expected)',
                data: forecastData,
                borderColor: '#9333ea',
                borderWidth: 2,
                borderDash: [5, 5],
                pointBackgroundColor: '#9333ea',
                pointRadius: 3,
                pointHoverRadius: 5,
                fill: false,
                tension: 0,
                spanGaps: true
            });
        }
    }

    if (bodChartInstance) bodChartInstance.destroy();

    Chart.defaults.color = '#64748b';
    Chart.defaults.font.family = 'Inter';

    const locFilter = document.getElementById('locationFilter').value;
    const spFilter = document.getElementById('samplingPointFilter').value;
    let chartTitleStr = `${param}`;
    if (locFilter !== 'All') chartTitleStr += ` at ${locFilter}`;
    if (spFilter !== 'All') chartTitleStr += ` (${spFilter})`;

    let delayed; // For progressive animation

    const chartLabels = Array.from(allTimeKeys).sort((a, b) => a - b).map(t => formatDateStr(t));

    bodChartInstance = new Chart(ctx, {
        type: 'line',
        data: { labels: chartLabels, datasets: datasets },
        options: {
            animation: {
                onComplete: () => { delayed = true; },
                delay: (context) => {
                    let delay = 0;
                    if (context.type === 'data' && context.mode === 'default' && !delayed) {
                        delay = context.dataIndex * 30 + context.datasetIndex * 100;
                    }
                    return delay;
                },
                duration: 1000,
                easing: 'easeOutCubic'
            },
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                title: {
                    display: true,
                    text: chartTitleStr,
                    color: isDark ? '#f8fafc' : '#334155',
                    font: {
                        size: 16,
                        family: 'Inter',
                        weight: '600'
                    },
                    padding: { top: 5, bottom: 15 }
                },
                legend: { 
                    display: true, 
                    position: 'top',
                    labels: {
                        color: '#94a3b8',
                        usePointStyle: true,
                        boxWidth: 8
                    }
                },
                zoom: {
                    zoom: {
                        wheel: { enabled: true },
                        pinch: { enabled: true },
                        mode: 'x',
                    },
                    pan: {
                        enabled: true,
                        mode: 'x',
                    }
                },
                tooltip: {
                    backgroundColor: 'rgba(15, 23, 42, 0.95)',
                    titleColor: '#f8fafc',
                    bodyColor: '#f8fafc',
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderWidth: 1,
                    padding: 12,
                    displayColors: true,
                    callbacks: {
                        afterBody: function(tooltipItems) {
                            const item = tooltipItems[0];
                            if (item.dataset.label === 'AI Forecast' || item.dataset.label.includes('Limit')) return;
                            
                            const dsLabel = item.dataset.label;
                            const timeKey = item.raw.timeKey;
                            const rcaKey = `${dsLabel}_${param}_${timeKey}`;
                            const rootCauses = JSON.parse(localStorage.getItem('env_rca') || '{}');
                            
                            if (rootCauses[rcaKey]) {
                                return `\nÃ¢Å¡Â Ã¯Â¸  Root Cause:\n${rootCauses[rcaKey]}`;
                            }
                        }
                    }
                }
            },
            onClick: (e, activeElements, chart) => {
                if (activeElements.length > 0) {
                    const el = activeElements[0];
                    const datasetIndex = el.datasetIndex;
                    const index = el.index;
                    const dataset = chart.data.datasets[datasetIndex];
                    
                    if (dataset.label === 'AI Forecast' || dataset.label.includes('Limit')) return;
                    
                    const dataPoint = dataset.data[index];
                    const dsLabel = dataset.label;
                    const timeKey = dataPoint.timeKey;
                    const dateStr = new Date(timeKey).toLocaleString('en-GB');
                    const rcaKey = `${dsLabel}_${param}_${timeKey}`;
                    
                    window.currentRcaKey = rcaKey;
                    
                    const rootCauses = JSON.parse(localStorage.getItem('env_rca') || '{}');
                    const existingCause = rootCauses[rcaKey];
                    
                    document.getElementById('rcaDetails').textContent = `Param: ${param} | Loc: ${dsLabel} | Date: ${dateStr}`;
                    document.getElementById('rcaComment').value = existingCause || '';
            document.getElementById('deleteRcaBtn').style.display = existingCause ? 'block' : 'none';
                    
                    document.getElementById('rcaModal').style.display = 'flex';
                }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { 
                        color: '#94a3b8',
                        autoSkip: true,
                        maxRotation: 45,
                        minRotation: 45
                    }
                },
                y: {
                    grid: { color: 'rgba(255,255,255,0.05)' },
                    ticks: { color: '#94a3b8' },
                    title: {
                        display: data.length > 0 && data[0].Unit ? true : false,
                        text: data.length > 0 && data[0].Unit ? `Unit: ${data[0].Unit}` : '',
                        color: '#94a3b8',
                        font: { family: 'Inter', size: 12 }
                    }
                }
            }
        }
    });
    } catch (err) {
        console.error("Chart Error:", err);
        alert("Chart Error: " + err.message);
    }
}

function updateTable(data, param) {
    if (!dataTableBody) return;
    dataTableBody.innerHTML = '';
    
    const statusFilterEl = document.getElementById('tableStatusFilter');
    const selectedStatusFilter = statusFilterEl ? statusFilterEl.value : 'All';
    
    let evaluatedData = data.map(row => {
        let isViolated = false;
        let isWarning = false;
        let standardDisplayArr = [];

        Object.entries(row.Standards).forEach(([k, v]) => {
            standardDisplayArr.push(`${k.replace('Standard ', '').replace('Standard', '')}: ${v}`);
            if (k.toLowerCase().includes('min')) {
                if (row.Result < v) isViolated = true;
                else if (row.Result < v + 0.5) isWarning = true;
            } else {
                if (row.Result > v) isViolated = true;
                else if (row.Result > v * 0.8) isWarning = true;
            }
        });

        let statusStr = 'Pass';
        if (isViolated) statusStr = 'Fail';
        else if (isWarning) statusStr = 'Warning';

        return { ...row, statusStr, standardDisplayArr };
    });

    if (selectedStatusFilter !== 'All') {
        evaluatedData = evaluatedData.filter(d => d.statusStr === selectedStatusFilter);
    }
    
    const recentData = [...evaluatedData].reverse().slice(0, 50);
    
    recentData.forEach(row => {
        const tr = document.createElement('tr');
        const dateStr = row.DateObj.toLocaleDateString('en-GB', { 
            day: '2-digit', month: 'short', year: 'numeric' 
        }).replace(/ /g, '-');

        let statusBadge = '';
        const cLang = typeof currentLang !== 'undefined' ? currentLang : 'en';
        const strPass = typeof translations !== 'undefined' ? translations[cLang]["status_pass"] : "Pass";
        const strFail = typeof translations !== 'undefined' ? translations[cLang]["status_fail"] : "Fail";
        const strWarning = typeof translations !== 'undefined' ? translations[cLang]["status_warning"] : "Warning";
        
        if (row.statusStr === 'Fail') {
            statusBadge = `<span class="status-badge status-fail"><i class="ph-fill ph-x-circle"></i> ${strFail}</span>`;
        } else if (row.statusStr === 'Warning') {
            statusBadge = `<span class="status-badge status-warning"><i class="ph-fill ph-warning-circle"></i> ${strWarning}</span>`;
        } else {
            statusBadge = `<span class="status-badge status-pass"><i class="ph-fill ph-check-circle"></i> ${strPass}</span>`;
        }

        tr.innerHTML = `
            <td>${dateStr}</td>
            <td>${row.Location}</td>
            <td>${row['Samping Point']}</td>
            <td><strong>${row.Result}</strong> <span style="font-size:12px; color:var(--text-muted)">${row.Unit}</span></td>
            <td><span style="font-size:12px; color:var(--text-muted)">${row.standardDisplayArr.join('<br>')}</span></td>
            <td>${statusBadge}</td>
        `;
        dataTableBody.appendChild(tr);
    });
}

// Map Initialization
let map = null;
let mapMarkers = [];
function initMap() {
    const mapEl = document.getElementById('interactiveMap');
    if (!mapEl) return;
    
    if (!map) {
        map = L.map('interactiveMap').setView([12.68, 101.25], 11);
        L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
            attribution: 'AGC Vinythai'
        }).addTo(map);
    }
}

function updateMap(data) {
    if (!map) return;
    
    // Clear previous markers
    mapMarkers.forEach(m => map.removeLayer(m));
    mapMarkers = [];

    const locCoords = {
        'MTP1': [12.68, 101.20],
        'MTP2': [12.69, 101.25],
        'MTP3': [12.70, 101.28],
        'MTP4': [12.67, 101.22]
    };

    ['MTP1', 'MTP2', 'MTP3', 'MTP4'].forEach(loc => {
        const locData = data.filter(d => d.Location === loc);
        if (locData.length > 0) {
            const latest = locData[locData.length - 1];
            
            let isViolated = false;
            let isWarning = false;
            if (latest.Standards) {
                Object.entries(latest.Standards).forEach(([k, v]) => {
                    if (k.toLowerCase().includes('min')) {
                        if (latest.Result < v) isViolated = true;
                        else if (latest.Result < v + 0.5) isWarning = true;
                    } else {
                        if (latest.Result > v) isViolated = true;
                        else if (latest.Result > v * 0.8) isWarning = true;
                    }
                });
            }

            let color = '#10b981'; // Green (Pass)
            let status = 'Pass';
            if (isViolated) { color = '#f43f5e'; status = 'Fail'; }
            else if (isWarning) { color = '#f59e0b'; status = 'Warning'; }

            const circle = L.circleMarker(locCoords[loc], {
                color: color,
                fillColor: color,
                fillOpacity: 0.7,
                radius: 12
            }).addTo(map);

            circle.bindPopup(`<strong>${loc}</strong><br>Status: ${status}<br>Latest ${latest.Parameter}: ${latest.Result} ${latest.Unit}`);
            mapMarkers.push(circle);
        }
    });
}

// Setup Filters
function setupFilters() {
    if (!typeFilter) return;
    
    const types = [...new Set(environmentalData.map(d => d.Type).filter(Boolean))].sort();
    typeFilter.innerHTML = '';
    types.forEach(t => {
        const option = document.createElement('option');
        option.value = t;
        option.textContent = t;
        if (t.toLowerCase().includes('wastewater')) option.selected = true;
        typeFilter.appendChild(option);
    });

    updateDropdowns(true, true, true);

    typeFilter.addEventListener('change', () => {
        updateDropdowns(true, true, true);
        updateDashboard();
    });
    parameterFilter.addEventListener('change', () => {
        updateDropdowns(false, true, true);
        updateDashboard();
    });
    locationFilter.addEventListener('change', () => {
        updateDropdowns(false, false, true);
        updateDashboard();
    });
    samplingPointFilter.addEventListener('change', updateDashboard);
    
    if (startDateFilter && endDateFilter) {
        startDateFilter.addEventListener('change', updateDashboard);
        endDateFilter.addEventListener('change', updateDashboard);

        const allDates = environmentalData.map(d => d.DateObj).filter(d => !isNaN(d));
        if (allDates.length > 0) {
            const minDate = new Date(Math.min(...allDates));
            const maxDate = new Date(Math.max(...allDates));
            startDateFilter.value = minDate.toISOString().split('T')[0];
            endDateFilter.value = maxDate.toISOString().split('T')[0];
        }
    }

    const tableStatusFilter = document.getElementById('tableStatusFilter');
    if (tableStatusFilter) {
        tableStatusFilter.addEventListener('change', updateDashboard);
    }
}

// Chatbot Logic
function initChatbot() {
    const chatbotToggle = document.getElementById('chatbotToggle');
    const chatbotPanel = document.getElementById('chatbotPanel');
    const chatbotClose = document.getElementById('chatbotClose');
    if (chatbotToggle) {
        chatbotToggle.addEventListener('click', () => chatbotPanel.classList.add('active'));
    }
    if (chatbotClose) {
        chatbotClose.addEventListener('click', () => chatbotPanel.classList.remove('active'));
    }

    const chatbotInput = document.getElementById('chatbotInput');
    const chatbotSend = document.getElementById('chatbotSend');
    const chatbotMessages = document.getElementById('chatbotMessages');
    
    if (chatbotInput && chatbotSend && chatbotMessages) {
        const handleChat = () => {
            const text = chatbotInput.value.trim();
            if (!text) return;
            
            const userDiv = document.createElement('div');
            userDiv.className = 'chat-message user';
            userDiv.innerHTML = `<div class="msg-bubble">${text}</div>`;
            chatbotMessages.appendChild(userDiv);
            chatbotInput.value = '';
            chatbotMessages.scrollTop = chatbotMessages.scrollHeight;
            
            const logs = JSON.parse(localStorage.getItem('environmental_chatbot_logs') || '[]');
            
            setTimeout(() => {
                let reply = "I'm sorry, I'm just a mockup right now. But I logged your feedback!";
                if (text.toLowerCase().includes("report") || text.toLowerCase().includes("eia")) {
                    reply = "You can view all EIA reports and documentation in the 'EIA & Monitoring Reports' section.";
                } else if (text.toLowerCase().includes("issue") || text.toLowerCase().includes("problem") || text.toLowerCase().includes("Ã Â¹â‚¬Ã Â¸ÂÃ Â¸Â´Ã Â¸â„¢")) {
                    reply = "I detected an alert keyword. I recommend checking the 'Incident & Complaints' tab or contacting EHS support immediately.";
                } else if (text.toLowerCase().includes("trend")) {
                    reply = "The general trend shows stable operation within the last 30 days. No critical violations found.";
                }
                
                const botDiv = document.createElement('div');
                botDiv.className = 'chat-message bot';
                botDiv.innerHTML = `<div class="msg-bubble">${reply}</div>`;
                chatbotMessages.appendChild(botDiv);
                chatbotMessages.scrollTop = chatbotMessages.scrollHeight;
                
                logs.push({ timestamp: new Date().toISOString(), user: text, bot: reply });
                localStorage.setItem('environmental_chatbot_logs', JSON.stringify(logs));
            }, 800);
        };
        
        chatbotSend.addEventListener('click', handleChat);
        chatbotInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') handleChat(); });
    }
}

// Hook it up to the existing init flow
const originalInit = init;
init = function() {
    originalInit(); // Calls the login init
    setupFilters();
    updateDashboard();
    initMap();
    initChatbot();

    // 1. Dynamic Greeting
    const greetingTitle = document.getElementById('greetingTitle');
    if (greetingTitle) {
        const hour = new Date().getHours();
        let timeGreeting = 'Good Evening';
        if (hour < 12) timeGreeting = 'Good Morning';
        else if (hour < 18) timeGreeting = 'Good Afternoon';
        greetingTitle.innerHTML = `${timeGreeting}, <span style="font-weight: 300;">Lovely Person</span> <i class="ph ph-hand-waving" style="color: #f59e0b;"></i>`;
    }

    // 3. Theme Toggle
    const themeBtn = document.getElementById('themeToggleBtn');
    const themeIcon = document.getElementById('themeIcon');
    const savedTheme = localStorage.getItem('env_theme') || 'dark';
    
    // Set initial theme
    document.documentElement.setAttribute('data-theme', savedTheme);
    if (themeIcon) {
        themeIcon.className = savedTheme === 'dark' ? 'ph ph-sun' : 'ph ph-moon';
    }

    if (themeBtn) {
        themeBtn.addEventListener('click', () => {
            const currentTheme = document.documentElement.getAttribute('data-theme');
            const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-theme', newTheme);
            localStorage.setItem('env_theme', newTheme);
            if (themeIcon) {
                themeIcon.className = newTheme === 'dark' ? 'ph ph-sun' : 'ph ph-moon';
            }
            // Re-render charts to update grid/text colors
            if (window.bodChartInstance) updateDashboard();
        });
    }

    // 4. Command Palette (Ctrl + K)
    const cmdModal = document.getElementById('cmdPaletteModal');
    const cmdInput = document.getElementById('cmdInput');
    const cmdResults = document.getElementById('cmdResults');

    const searchOptions = [
        { title: 'Hub Summary', icon: 'ph-house', action: () => document.querySelector('[data-target="page-hub"]').click() },
        { title: 'Environmental Dashboard', icon: 'ph-chart-bar', action: () => document.querySelector('[data-target="page-dashboard"]').click() },
        { title: 'Incident & Complaints Tracker', icon: 'ph-warning-circle', action: () => document.querySelector('[data-target="page-complaints"]').click() },
        { title: 'EIA Reports', icon: 'ph-file-text', action: () => document.querySelector('[data-target="page-eia"]').click() },
        { title: 'Other Reports', icon: 'ph-clipboard-text', action: () => document.querySelector('[data-target="page-reports"]').click() },
        { title: 'Compliance Calendar', icon: 'ph-calendar-check', action: () => document.querySelector('[data-target="page-calendar"]').click() },
        { title: 'Waste Management', icon: 'ph-trash', action: () => document.querySelector('[data-target="page-waste"]').click() },
        { title: 'Legal & Standard Limits', icon: 'ph-scales', action: () => document.querySelector('[data-target="page-standards"]').click() },
        { title: 'Environmental KPI', icon: 'ph-chart-line-up', action: () => document.querySelector('[data-target="page-kpi"]').click() },
        { title: 'Toggle Theme', icon: 'ph-moon', action: () => themeBtn.click() },
        { title: 'Export Data', icon: 'ph-download-simple', action: () => { const btn = document.getElementById('exportDataBtn'); if(btn) btn.click(); } }
    ];

    const renderCmdResults = (query) => {
        cmdResults.innerHTML = '';
        const lowerQuery = query.toLowerCase();
        let filtered = searchOptions.filter(opt => opt.title.toLowerCase().includes(lowerQuery));
        
        if (query.trim() !== '') {
            if (typeof kpiExternalData !== 'undefined' && kpiExternalData.categories) {
                kpiExternalData.categories.forEach(cat => {
                    cat.kpis.forEach(kpi => {
                        if (kpi.name.toLowerCase().includes(lowerQuery) || kpi.desc.toLowerCase().includes(lowerQuery)) {
                            filtered.push({ title: `KPI: ${kpi.name}`, icon: 'ph-chart-line-up', action: () => document.querySelector('[data-target="page-kpi"]').click() });
                        }
                    });
                });
            }
            if (typeof incidentData !== 'undefined') {
                incidentData.forEach(inc => {
                    if (inc.topic.toLowerCase().includes(lowerQuery) || inc.id.toLowerCase().includes(lowerQuery)) {
                        filtered.push({ title: `Incident: ${inc.id} - ${inc.topic}`, icon: 'ph-warning-circle', action: () => document.querySelector('[data-target="page-complaints"]').click() });
                    }
                });
            }
            if (typeof eiaData !== 'undefined') {
                eiaData.forEach(doc => {
                    if (doc.title.toLowerCase().includes(lowerQuery)) {
                        filtered.push({ title: `EIA: ${doc.title}`, icon: 'ph-file-text', action: () => document.querySelector('[data-target="page-eia"]').click() });
                    }
                });
            }
            if (typeof labReportsData !== 'undefined') {
                labReportsData.forEach(doc => {
                    if (doc.title.toLowerCase().includes(lowerQuery)) {
                        filtered.push({ title: `Report: ${doc.title}`, icon: 'ph-clipboard-text', action: () => document.querySelector('[data-target="page-reports"]').click() });
                    }
                });
            }
        }
        
        if (filtered.length === 0) {
            cmdResults.innerHTML = '<div class="cmd-item" style="color: var(--text-muted);">No results found</div>';
            return;
        }

        filtered = filtered.slice(0, 20);

        filtered.forEach((opt, index) => {
            const div = document.createElement('div');
            div.className = 'cmd-item';
            if (index === 0) div.classList.add('active'); // Highlight first
            div.innerHTML = `<i class="ph ${opt.icon}"></i> ${opt.title}`;
            div.addEventListener('click', () => {
                cmdModal.style.display = 'none';
                opt.action();
            });
            cmdResults.appendChild(div);
        });
    };

    if (cmdModal && cmdInput) {
        const cmdHintBtn = document.getElementById('cmdHint');
        if (cmdHintBtn) {
            cmdHintBtn.addEventListener('click', () => {
                cmdModal.style.display = 'flex';
                cmdInput.value = '';
                renderCmdResults('');
                setTimeout(() => cmdInput.focus(), 50);
            });
        }

        document.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
                e.preventDefault();
                cmdModal.style.display = 'flex';
                cmdInput.value = '';
                renderCmdResults('');
                setTimeout(() => cmdInput.focus(), 50);
            }
            if (e.key === 'Escape' && cmdModal.style.display === 'flex') {
                cmdModal.style.display = 'none';
            }
        });

        cmdInput.addEventListener('input', (e) => renderCmdResults(e.target.value));
        
        cmdInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                const active = cmdResults.querySelector('.cmd-item.active') || cmdResults.querySelector('.cmd-item');
                if (active) active.click();
            }
        });

        cmdModal.addEventListener('click', (e) => {
            if (e.target === cmdModal) cmdModal.style.display = 'none';
        });
    }

    // Removed old Theme Toggle code

    // Export Data to CSV
    const exportDataBtn = document.getElementById('exportDataBtn');
    if (exportDataBtn) {
        exportDataBtn.addEventListener('click', () => {
            const data = window.currentFilteredData;
            if (!data || data.length === 0) return alert("No data available to export.");
            
            let csvContent = "Date,Location,Sampling Point,Type,Parameter,Result,Unit,Standards\n";
            data.forEach(row => {
                const dateStr = row.DateObj.toISOString().split('T')[0];
                const stdStr = JSON.stringify(row.Standards).replace(/"/g, '""');
                csvContent += `"${dateStr}","${row.Location}","${row['Samping Point']}","${row.Type}","${row.Parameter}","${row.Result}","${row.Unit}","${stdStr}"\n`;
            });
            
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement("a");
            const url = URL.createObjectURL(blob);
            link.setAttribute("href", url);
            link.setAttribute("download", `Environmental_Data_${new Date().toISOString().split('T')[0]}.csv`);
            link.style.visibility = 'hidden';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        });
    }

    // Save Graph Image
    const exportGraphBtn = document.getElementById('exportGraphBtn');
    if (exportGraphBtn) {
        exportGraphBtn.addEventListener('click', () => {
            if (bodChartInstance) {
                const canvas = document.getElementById('bodChart');
                
                // Create a temporary canvas to draw a solid background
                const tempCanvas = document.createElement('canvas');
                tempCanvas.width = canvas.width;
                tempCanvas.height = canvas.height;
                const ctx = tempCanvas.getContext('2d');
                
                // Determine background color based on theme
                const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
                ctx.fillStyle = isDark ? '#1e293b' : '#ffffff';
                ctx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
                
                // Draw the original chart over the background
                ctx.drawImage(canvas, 0, 0);
                
                const link = document.createElement('a');
                const param = document.getElementById('parameterFilter') ? document.getElementById('parameterFilter').value : 'Chart';
                link.download = `${param}_Trend_${new Date().toISOString().split('T')[0]}.png`;
                link.href = tempCanvas.toDataURL('image/png');
                link.click();
            }
        });
    }

    // AI Predictive Toggle
    window.isAIPredictiveEnabled = true;
    const chartBadge = document.getElementById('chart-badge');
    if (chartBadge) {
        chartBadge.style.cursor = 'pointer';
        chartBadge.style.userSelect = 'none';
        chartBadge.style.transition = 'all 0.3s ease';
        chartBadge.innerHTML = '<i class="ph-fill ph-sparkle"></i> AI Predictive: ON';
        
        chartBadge.addEventListener('click', () => {
            window.isAIPredictiveEnabled = !window.isAIPredictiveEnabled;
            if (window.isAIPredictiveEnabled) {
                chartBadge.innerHTML = '<i class="ph-fill ph-sparkle"></i> AI Predictive: ON';
                chartBadge.style.opacity = '1';
                chartBadge.style.filter = 'grayscale(0%)';
            } else {
                chartBadge.innerHTML = '<i class="ph ph-sparkle"></i> AI Predictive: OFF';
                chartBadge.style.opacity = '0.6';
                chartBadge.style.filter = 'grayscale(100%)';
            }
            if (typeof updateDashboard === 'function') updateDashboard();
        });
    }

    // Admin Export Feedbacks via Settings Button (Robust Event Delegation for Cache Protection)
    document.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (btn && (btn.id === 'settingsBtn' || btn.title.includes('Settings') || btn.title.includes('Admin') || (btn.querySelector && btn.querySelector('.ph-gear')))) {
            const pass = prompt("Ã°Å¸â€â€™ Admin Access Required\nPlease enter the password to export data logs:");
            
            if (pass === 'admin') {
                // 1. Export Chatbot Logs
                const chatLogs = JSON.parse(localStorage.getItem('environmental_chatbot_logs') || '[]');
                if (chatLogs.length > 0) {
                    let chatCsv = "Timestamp,UserMessage,BotReply\n";
                    chatLogs.forEach(log => {
                        chatCsv += `"${log.timestamp}","${log.user.replace(/"/g, '""')}","${log.bot.replace(/"/g, '""')}"\n`;
                    });
                    const blob1 = new Blob([chatCsv], { type: 'text/csv;charset=utf-8;' });
                    const link1 = document.createElement("a");
                    link1.setAttribute("href", URL.createObjectURL(blob1));
                    link1.setAttribute("download", `Chatbot_Logs_${new Date().toISOString().split('T')[0]}.csv`);
                    link1.style.display = 'none';
                    document.body.appendChild(link1);
                    link1.click();
                    document.body.removeChild(link1);
                }

                // 2. Export Feedback Logs
                const feedbackLogs = JSON.parse(localStorage.getItem('env_feedbacks') || '[]');
                if (feedbackLogs.length > 0) {
                    let fbCsv = "Date,Rating,Comment\n";
                    feedbackLogs.forEach(log => {
                        fbCsv += `"${log.date}","${log.rating} Stars","${(log.comment || '').replace(/"/g, '""')}"\n`;
                    });
                    const blob2 = new Blob([fbCsv], { type: 'text/csv;charset=utf-8;' });
                    const link2 = document.createElement("a");
                    link2.setAttribute("href", URL.createObjectURL(blob2));
                    link2.setAttribute("download", `User_Feedback_Logs_${new Date().toISOString().split('T')[0]}.csv`);
                    link2.style.display = 'none';
                    document.body.appendChild(link2);
                    setTimeout(() => {
                        link2.click();
                        document.body.removeChild(link2);
                    }, 200); // Small delay to ensure both downloads trigger correctly
                }

                if (chatLogs.length === 0 && feedbackLogs.length === 0) {
                    alert("No logs found to export.");
                } else {
                    setTimeout(() => alert("Export complete!"), 500);
                }
            } else if (pass !== null) {
                alert("Ã¢ÂÅ’ Incorrect password");
            }
        }
    });

    // Presentation Mode Logic
    const presentationModeBtn = document.getElementById('presentationModeBtn');
    if (presentationModeBtn) {
        presentationModeBtn.addEventListener('click', () => {
            document.body.classList.toggle('presentation-mode');
            if (bodChartInstance) setTimeout(() => bodChartInstance.resize(), 100);
            if (map) setTimeout(() => map.invalidateSize(), 100);
        });
    }

    // --- Community Feedback Board Logic ---
    const feedbackBtn = document.getElementById('feedbackBtn');
    
    // Switch to feedback page
    if (feedbackBtn) {
        feedbackBtn.addEventListener('click', () => {
            document.querySelectorAll('.spa-page').forEach(page => page.style.display = 'none');
            document.getElementById('page-feedback').style.display = 'block';
            loadFeedbackBoard();
        });
    }

    // Modal elements
    const writeReviewModal = document.getElementById('writeReviewModal');
    const openFeedbackFormBtn = document.getElementById('openFeedbackFormBtn');
    const closeReviewModalBtns = writeReviewModal ? writeReviewModal.querySelectorAll('.close-modal') : [];
    
    if (openFeedbackFormBtn && writeReviewModal) {
        openFeedbackFormBtn.addEventListener('click', () => {
            writeReviewModal.style.display = 'flex';
            document.getElementById('reviewAuthor').value = '';
            document.getElementById('reviewComment').value = '';
            reviewSelectedRating = 0;
            updateReviewStars(0);
        });
    }

    closeReviewModalBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            writeReviewModal.style.display = 'none';
        });
    });

    if (writeReviewModal) {
        writeReviewModal.addEventListener('click', (e) => {
            if (e.target === writeReviewModal) {
                writeReviewModal.style.display = 'none';
            }
        });
    }

    // Star Rating Logic
    const reviewStars = document.querySelectorAll('#reviewStarRating .ph-star');
    let reviewSelectedRating = 0;

    function updateReviewStars(val) {
        reviewStars.forEach(s => {
            if (parseInt(s.getAttribute('data-rating')) <= val) {
                s.style.color = '#f59e0b';
            } else {
                s.style.color = '#cbd5e1';
            }
        });
    }

    reviewStars.forEach(star => {
        star.addEventListener('mouseover', function() {
            updateReviewStars(parseInt(this.getAttribute('data-rating')));
        });
        star.addEventListener('mouseout', function() {
            updateReviewStars(reviewSelectedRating);
        });
        star.addEventListener('click', function() {
            reviewSelectedRating = parseInt(this.getAttribute('data-rating'));
            updateReviewStars(reviewSelectedRating);
        });
    });

    // Submit Logic
    const submitReviewBtn = document.getElementById('submitReviewBtn');
    if (submitReviewBtn) {
        submitReviewBtn.addEventListener('click', async () => {
            if (reviewSelectedRating === 0) {
                alert("Please select a star rating.");
                return;
            }
            
            const author = document.getElementById('reviewAuthor').value.trim() || 'Anonymous';
            const category = document.getElementById('reviewCategory').value;
            const comment = document.getElementById('reviewComment').value.trim();

            if (!comment) {
                alert("Please enter your feedback.");
                return;
            }

            const payload = {
                author,
                rating: reviewSelectedRating,
                category,
                comment
            };

            submitReviewBtn.innerHTML = '<i class="ph ph-spinner ph-spin"></i> Submitting...';
            submitReviewBtn.disabled = true;

            try {
                const res = await fetch('/api/feedback', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                
                if(res.ok) {
                    writeReviewModal.style.display = 'none';
                    loadFeedbackBoard();
                } else {
                    alert("Failed to submit feedback. Ensure the local server is running.");
                }
            } catch(e) {
                console.error("Error submitting feedback:", e);
                alert("Error submitting feedback.");
            } finally {
                submitReviewBtn.innerHTML = 'Submit Review';
                submitReviewBtn.disabled = false;
            }
        });
    }

    // Load Feedback Board Data
    async function loadFeedbackBoard() {
        const container = document.getElementById('feedbackFeedContainer');
        if (!container) return;
        
        container.innerHTML = '<p style="text-align: center; color: var(--text-muted); padding: 40px;"><i class="ph ph-spinner ph-spin" style="font-size: 2rem;"></i> Loading...</p>';
        
        try {
            const res = await fetch('/api/feedback?t=' + Date.now());
            if (!res.ok) throw new Error('Failed to fetch');
            const data = await res.json();
            
            if (data.length === 0) {
                container.innerHTML = '<p style="text-align: center; color: var(--text-muted); padding: 40px;">No reviews yet. Be the first!</p>';
                document.getElementById('averageRatingText').innerText = '0.0';
                document.getElementById('averageRatingStars').innerHTML = '<i class="ph-fill ph-star" style="color: #cbd5e1;"></i>'.repeat(5);
                return;
            }

            let totalRating = 0;
            let html = '';

            data.forEach(item => {
                totalRating += item.rating;
                
                // Colorize tags
                let tagColor = '#3498db';
                let tagBg = 'rgba(52, 152, 219, 0.1)';
                if (item.category.includes('Bug')) {
                    tagColor = '#e74c3c';
                    tagBg = 'rgba(231, 76, 60, 0.1)';
                } else if (item.category.includes('Feature')) {
                    tagColor = '#2ecc71';
                    tagBg = 'rgba(46, 204, 113, 0.1)';
                } else if (item.category.includes('UI')) {
                    tagColor = '#9b59b6';
                    tagBg = 'rgba(155, 89, 182, 0.1)';
                }

                const dateStr = new Date(item.timestamp).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

                html += `
                    <div class="card soft-shadow" style="padding: 20px; text-align: left; background: var(--bg-card);">
                        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 15px;">
                            <div style="display: flex; align-items: center; gap: 10px;">
                                <div style="width: 40px; height: 40px; background: #e2e8f0; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: bold; color: #64748b;">
                                    ${item.author.charAt(0).toUpperCase()}
                                </div>
                                <div>
                                    <h4 style="margin: 0; color: var(--text-main);">${item.author}</h4>
                                    <div style="display: flex; align-items: center; gap: 10px; margin-top: 5px;">
                                        <div style="color: #f1c40f; font-size: 0.9rem;">
                                            ${'<i class="ph-fill ph-star"></i>'.repeat(item.rating)}${'<i class="ph-fill ph-star" style="color: #cbd5e1;"></i>'.repeat(5 - item.rating)}
                                        </div>
                                        <span style="color: var(--text-muted); font-size: 0.8rem;">${dateStr}</span>
                                    </div>
                                </div>
                            </div>
                            <div style="display: flex; align-items: center; gap: 10px;">
                                <span class="badge" style="background: ${tagBg}; color: ${tagColor}; font-size: 0.8rem;">${item.category}</span>
                                <button class="delete-feedback-btn" data-id="${item.id}" style="background: transparent; border: none; color: #cbd5e1; cursor: pointer; transition: color 0.2s;" onmouseover="this.style.color='#ef4444'" onmouseout="this.style.color='#cbd5e1'" title="Delete Feedback">
                                    <i class="ph-bold ph-trash"></i>
                                </button>
                            </div>
                        </div>
                        <p style="margin: 0; color: var(--text-main); line-height: 1.5; white-space: pre-wrap;">${item.comment}</p>
                    </div>
                `;
            });

            container.innerHTML = html;

            // Update average
            const avg = (totalRating / data.length).toFixed(1);
            document.getElementById('averageRatingText').innerText = avg;
            
            const fullStars = Math.round(avg);
            document.getElementById('averageRatingStars').innerHTML = 
                '<i class="ph-fill ph-star"></i>'.repeat(fullStars) + 
                '<i class="ph-fill ph-star" style="color: rgba(255,255,255,0.2);"></i>'.repeat(5 - fullStars);

            // Bind delete buttons
            const deleteBtns = container.querySelectorAll('.delete-feedback-btn');
            deleteBtns.forEach(btn => {
                btn.addEventListener('click', async () => {
                    const id = parseInt(btn.getAttribute('data-id'));
                    const pwd = prompt("Enter Admin Password to delete this feedback:");
                    if (pwd) {
                        try {
                            const res = await fetch('/api/feedback', {
                                method: 'DELETE',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ id, password: pwd })
                            });
                            const result = await res.json();
                            if (res.ok) {
                                loadFeedbackBoard(); // reload the board
                            } else {
                                alert(result.error || "Failed to delete.");
                            }
                        } catch (err) {
                            alert("Network error.");
                        }
                    }
                });
            });

        } catch (err) {
            container.innerHTML = '<p style="text-align: center; color: #e74c3c; padding: 40px;">Failed to load feedback. Ensure local server is running.</p>';
        }
    }
    // --- End Community Feedback Logic ---

    // RCA Modal Logic
    const rcaModal = document.getElementById('rcaModal');
    const closeRcaModal = document.getElementById('closeRcaModal');
    const saveRcaBtn = document.getElementById('saveRcaBtn');
    const deleteRcaBtn = document.getElementById('deleteRcaBtn');
    
    if (rcaModal) {
        if (closeRcaModal) closeRcaModal.addEventListener('click', () => rcaModal.style.display = 'none');
        rcaModal.addEventListener('click', (e) => { if (e.target === rcaModal) rcaModal.style.display = 'none'; });
        
        if (saveRcaBtn) {
            saveRcaBtn.addEventListener('click', () => {
                const comment = document.getElementById('rcaComment').value.trim();
                
                // Security check
                const pass = prompt("Ã°Å¸â€â€™ Admin Access Required\nPlease enter the password to save this root cause analysis:");
                if (pass !== 'admin') {
                    if (pass !== null) alert("Ã¢ÂÅ’ Incorrect password");
                    return;
                }

                if (window.currentRcaKey) {
                    const rootCauses = JSON.parse(localStorage.getItem('env_rca') || '{}');
                    if (comment) {
                        rootCauses[window.currentRcaKey] = comment;
                    } else {
                        delete rootCauses[window.currentRcaKey];
                    }
                    localStorage.setItem('env_rca', JSON.stringify(rootCauses));
                    rcaModal.style.display = 'none';
                    if (typeof updateDashboard === 'function') updateDashboard();
                }
            });
        }
        
        if (deleteRcaBtn) {
            deleteRcaBtn.addEventListener('click', () => {
                // Security check
                const pass = prompt("Ã°Å¸â€â€™ Admin Access Required\nPlease enter the password to delete this root cause analysis:");
                if (pass !== 'admin') {
                    if (pass !== null) alert("Ã¢ÂÅ’ Incorrect password");
                    return;
                }

                if (window.currentRcaKey) {
                    const rootCauses = JSON.parse(localStorage.getItem('env_rca') || '{}');
                    delete rootCauses[window.currentRcaKey];
                }
            });
        }
    }

    // Report Issue Logic
    const reportIssueBtn = document.getElementById('reportIssueBtn');
    if (reportIssueBtn) {
        reportIssueBtn.addEventListener('click', () => {
            const subject = encodeURIComponent("[EnviTrack] แจ้งปัญหาสิ่งแวดล้อม/ข้อเสนอแนะ");
            const body = encodeURIComponent("สถานที่ (Location):\n\nรายละเอียด (Issue Description):\n\nวันที่ (Date):\n\nชื่อผู้แจ้ง (Reporter Info):\n");
            window.location.href = `mailto:jennarong.noom@agc.com?subject=${subject}&body=${body}`;
        });
    }

    // Voice Assistant Logic
    const readAiBtn = document.getElementById('readAiBtn');
    if (readAiBtn) {
        readAiBtn.addEventListener('click', () => {
            const aiText = document.getElementById('aiInsightsText');
            if (aiText && window.speechSynthesis) {
                const msg = new SpeechSynthesisUtterance(aiText.innerText.replace('AI Analysis for', ''));
                msg.lang = 'en-US';
                window.speechSynthesis.speak(msg);
            }
        });
    }

    // Time Machine Logic
    let playbackInterval = null;
    const playBtn = document.getElementById('playBtn');
    const playbackSlider = document.getElementById('playbackSlider');
    if (playBtn && playbackSlider) {
        playBtn.addEventListener('click', () => {
            const playIcon = document.getElementById('playIcon');
            if (playbackInterval) {
                clearInterval(playbackInterval);
                playbackInterval = null;
                if (playIcon) playIcon.className = 'ph-fill ph-play';
            } else {
                if (playIcon) playIcon.className = 'ph-fill ph-pause';
                if (parseInt(playbackSlider.value) >= parseInt(playbackSlider.max)) {
                    playbackSlider.value = 0;
                }
                playbackInterval = setInterval(() => {
                    let val = parseInt(playbackSlider.value);
                    if (val < parseInt(playbackSlider.max)) {
                        playbackSlider.value = val + 1;
                        updateDashboard();
                    } else {
                        clearInterval(playbackInterval);
                        playbackInterval = null;
                        if (playIcon) playIcon.className = 'ph-fill ph-play';
                    }
                }, 800);
            }
        });

        playbackSlider.addEventListener('input', () => {
            updateDashboard();
        });
    }
};

// Router
function initRouter() {

    // Sidebar Toggle Logic
    const sidebarToggleBtn = document.getElementById('sidebarToggleBtn');
    const sidebar = document.querySelector('.sidebar');
    if (sidebarToggleBtn && sidebar) {
        // Remove existing listener if any to prevent duplicates (though we checked there isn't one)
        const newBtn = sidebarToggleBtn.cloneNode(true);
        sidebarToggleBtn.parentNode.replaceChild(newBtn, sidebarToggleBtn);
        newBtn.addEventListener('click', () => {
            sidebar.classList.toggle('collapsed');
            setTimeout(() => window.dispatchEvent(new Event('resize')), 300);
        });
    }

    const navItems = document.querySelectorAll('.nav-item');
    const spaPages = document.querySelectorAll('.spa-page');
    const hubCards = document.querySelectorAll('.hub-card[data-target]');

    function navigateTo(targetId) {
        spaPages.forEach(page => {
            page.style.display = 'none';
            page.classList.remove('active');
        });
        
        navItems.forEach(nav => nav.classList.remove('active'));

        const targetPage = document.getElementById(targetId);
        if (targetPage) {
            targetPage.style.display = 'block';
            targetPage.classList.add('active');
        }

        const activeNav = document.querySelector(`.nav-item[data-target="${targetId}"]`);
        if (activeNav) activeNav.classList.add('active');

        const dashboardFilters = document.getElementById('dashboardFilters');
        if (dashboardFilters) {
            dashboardFilters.style.display = (targetId === 'page-dashboard') ? 'flex' : 'none';
        }

        if (targetId === 'page-dashboard') {
            window.dispatchEvent(new Event('resize'));
            if (typeof map !== 'undefined' && map) map.invalidateSize();
        }
    }

    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const target = item.getAttribute('data-target');
            if (target) navigateTo(target);
        });
    });

    hubCards.forEach(card => {
        card.addEventListener('click', () => {
            const target = card.getAttribute('data-target');
            if (target) navigateTo(target);
        });
    });

    // Waste Management Sub-module Tabs
    const wasteTabsBtn = document.querySelectorAll('#wasteTabs .kpi-tab');
    wasteTabsBtn.forEach(tab => {
        tab.addEventListener('click', (e) => {
            wasteTabsBtn.forEach(t => t.classList.remove('active'));
            e.target.classList.add('active');
            
            document.getElementById('waste-summary-tab').style.display = 'none';
            document.getElementById('waste-inventory-tab').style.display = 'none';
            
            const targetId = e.target.getAttribute('data-tab') + '-tab';
            document.getElementById(targetId).style.display = 'block';
        });
    });
}

function renderMonthlyKPIs(selectedMonth) {
    if (typeof monthlyKPIData === 'undefined' || !monthlyKPIData) return;

    // Default to the first month if not provided
    if (!selectedMonth) {
        selectedMonth = monthlyKPIData.months[0];
    }

    // 1. Populate Dropdown
    const monthSelect = document.getElementById('monthlyKpiMonthSelect');
    if (monthSelect && monthSelect.options.length === 0) {
        monthSelect.innerHTML = '';
        monthlyKPIData.months.forEach(m => {
            const opt = document.createElement('option');
            opt.value = m;
            opt.textContent = m;
            if (m === selectedMonth) opt.selected = true;
            monthSelect.appendChild(opt);
        });

        // Add event listener
        monthSelect.addEventListener('change', (e) => {
            renderMonthlyKPIs(e.target.value);
        });
    }

    const d = monthlyKPIData.monthData && monthlyKPIData.monthData[selectedMonth] ? monthlyKPIData.monthData[selectedMonth] : null;

    // 2. Render Summary Cards
    const cardsContainer = document.getElementById('monthlyKpiCardsContainer');
    if (cardsContainer) {
        if (d) {
            cardsContainer.innerHTML = `
                <div class="kpi-card glassmorphism">
                    <h3>Overall Compliance</h3>
                    <div class="kpi-value" style="color: var(--accent-green);">${d.overallCompliance}</div>
                    <div style="font-size: 12px; color: var(--text-muted); margin-top: 5px;">${d.complianceChange} vs Last Month</div>
                </div>
                <div class="kpi-card glassmorphism">
                    <h3>Total Monitored</h3>
                    <div class="kpi-value" style="color: var(--text-main);">${d.totalMonitored}</div>
                    <div style="font-size: 12px; color: var(--text-muted); margin-top: 5px;">Monitoring points across all sites</div>
                </div>
                <div class="kpi-card glassmorphism">
                    <h3>Exceedances</h3>
                    <div class="kpi-value" style="${d.exceedances > 0 ? 'color: var(--accent-red);' : 'color: var(--text-main);'}">${d.exceedances}</div>
                    <div style="font-size: 12px; color: var(--text-muted); margin-top: 5px;">Incidents requiring CAPA</div>
                </div>
            `;
        } else {
            cardsContainer.innerHTML = `
                <div class="kpi-card glassmorphism">
                    <h3>Overall Compliance</h3><div class="kpi-value" style="color: var(--text-muted);">No Data</div>
                </div>
                <div class="kpi-card glassmorphism">
                    <h3>Total Monitored</h3><div class="kpi-value" style="color: var(--text-muted);">-</div>
                </div>
                <div class="kpi-card glassmorphism">
                    <h3>Exceedances</h3><div class="kpi-value" style="color: var(--text-muted);">-</div>
                </div>
            `;
        }
    }

    // 3. Render Trend Chart (We keep the trend chart visible even if no data for the current month, as it shows 6 months)
    const trendCanvas = document.getElementById('monthlyKpiTrendChart');
    if (trendCanvas) {
        if (window.monthlyTrendChartInstance) {
            window.monthlyTrendChartInstance.destroy();
        }
        
        const ctx = trendCanvas.getContext('2d');
        let gradient = ctx.createLinearGradient(0, 0, 0, 400);
        gradient.addColorStop(0, 'rgba(0, 240, 255, 0.2)');
        gradient.addColorStop(1, 'rgba(0, 240, 255, 0)');

        window.monthlyTrendChartInstance = new Chart(ctx, {
            type: 'line',
            data: {
                labels: monthlyKPIData.trendData.labels,
                datasets: [{
                    label: 'Compliance Rate (%)',
                    data: monthlyKPIData.trendData.complianceRate,
                    borderColor: '#00f0ff',
                    backgroundColor: gradient,
                    borderWidth: 3,
                    tension: 0.4,
                    fill: true,
                    pointBackgroundColor: '#121212',
                    pointBorderColor: '#00f0ff',
                    pointBorderWidth: 2,
                    pointRadius: 4,
                    pointHoverRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: 'rgba(18, 18, 18, 0.9)',
                        titleColor: '#e0e0e0',
                        bodyColor: '#e0e0e0',
                        borderColor: 'rgba(255,255,255,0.1)',
                        borderWidth: 1,
                        padding: 12,
                        displayColors: false,
                        callbacks: {
                            label: function(context) { return Number(context.parsed.y).toFixed(1) + '%'; }
                        }
                    }
                },
                scales: {
                    y: {
                        min: 0,
                        max: 150,
                        grid: { color: 'rgba(255, 255, 255, 0.05)' },
                        ticks: {
                            callback: function(value) { return Number(value).toFixed(1) + '%'; },
                            font: { family: "'Inter', sans-serif", size: 11 }
                        }
                    },
                    x: {
                        grid: { display: false },
                        ticks: { font: { family: "'Inter', sans-serif", size: 11 } }
                    }
                }
            }
        });
    }


    
    // 4. Render Table
    const tbody = document.querySelector('#monthlyKpiDataTable tbody');
    if (tbody) {
        tbody.innerHTML = '';
        
        if (d && d.categories) {
            d.categories.forEach(cat => {
                const numAreas = cat.areas && cat.areas.length > 0 ? cat.areas.length : 1;
                
                if (cat.areas && cat.areas.length > 0) {
                    cat.areas.forEach((area, index) => {
                        let badgeClass = 'achieved';
                        let badgeIcon = 'ph-check-circle';
                        if (area.status === 'Warning') { badgeClass = 'warning'; badgeIcon = 'ph-warning'; }
                        if (area.status === 'Failed') { badgeClass = 'failed'; badgeIcon = 'ph-warning-circle'; }

                        const tr = document.createElement('tr');
                        let html = '';
                        
                        if (index === 0) {
                            html += `
                            <td rowspan="${numAreas}" style="width: 25%; vertical-align: top; background-color: var(--bg-card); border-right: 1px solid var(--border-color);">
                                <div style="font-weight:600; color: var(--text-main);">${cat.name}</div>
                                <div style="font-size:12px; color: var(--text-muted);">${cat.description}</div>
                            </td>`;
                        }
                        
                        html += `
                            <td style="font-size:13px; color: var(--text-main); font-weight: 600; border-left: 1px solid var(--border-color); border-bottom: 1px solid var(--border-color); background-color: var(--bg-color);">${area.areaName || '-'}</td>
                            <td style="text-align: center; font-weight: 500; width: 10%; border-bottom: 1px solid var(--border-color); background-color: var(--bg-color);">${area.monitoredPoints}</td>
                            <td style="font-size:13px; color: var(--text-main); font-weight: 500; border-bottom: 1px solid var(--border-color); background-color: var(--bg-color);">${area.pointName || '-'}</td>
                            <td style="text-align: center; font-weight: 500; width: 10%; border-bottom: 1px solid var(--border-color); background-color: var(--bg-color);">${area.numParameters || '-'}</td>
                            <td style="text-align: center; width: 15%; border-bottom: 1px solid var(--border-color); background-color: var(--bg-color);">
                                <span style="color: var(--accent-green); font-weight: 600;">${area.passed}</span> / 
                                <span style="${area.failed > 0 ? 'color: var(--accent-red); font-weight: 600;' : 'color: var(--text-muted);'}">${area.failed}</span>
                            </td>
                            <td style="text-align: center; font-weight: 600; font-size: 14px; width: 10%; border-bottom: 1px solid var(--border-color); background-color: var(--bg-color);">${area.compliance}</td>
                            <td style="text-align: center; width: 15%; border-bottom: 1px solid var(--border-color); background-color: var(--bg-color);">
                                <span class="kpi-badge ${badgeClass}"><i class="ph ${badgeIcon}"></i> ${area.status}</span>
                            </td>
                        `;
                        
                        tr.innerHTML = html;
                        tbody.appendChild(tr);
                    });
                } else {
                    let badgeClass = 'achieved';
                    let badgeIcon = 'ph-check-circle';
                    if (cat.status === 'Warning') { badgeClass = 'warning'; badgeIcon = 'ph-warning'; }
                    if (cat.status === 'Failed') { badgeClass = 'failed'; badgeIcon = 'ph-warning-circle'; }

                    const tr = document.createElement('tr');
                    tr.innerHTML = `
                        <td style="width: 25%;">
                            <div style="font-weight:600; color: var(--text-main);">${cat.name}</div>
                            <div style="font-size:12px; color: var(--text-muted);">${cat.description}</div>
                        </td>
                        <td style="font-size:13px; color: var(--text-main); font-weight: 500;">${cat.area || '-'}</td>
                        <td style="text-align: center; font-weight: 500; width: 10%;">${cat.monitoredPoints}</td>
                        <td style="font-size:13px; color: var(--text-main); font-weight: 500;">${cat.pointName || '-'}</td>
                        <td style="text-align: center; font-weight: 500; width: 10%;">${cat.numParameters || '-'}</td>
                        <td style="text-align: center; width: 15%;">
                            <span style="color: var(--accent-green); font-weight: 600;">${cat.passed}</span> / 
                            <span style="${cat.failed > 0 ? 'color: var(--accent-red); font-weight: 600;' : 'color: var(--text-muted);'}">${cat.failed}</span>
                        </td>
                        <td style="text-align: center; font-weight: 600; font-size: 14px; width: 10%;">${cat.compliance}</td>
                        <td style="text-align: center; width: 15%;">
                            <span class="kpi-badge ${badgeClass}"><i class="ph ${badgeIcon}"></i> ${cat.status}</span>
                        </td>
                    `;
                    tbody.appendChild(tr);
                }
            });
        } else {
            // No Data state
            const tr = document.createElement('tr');
            tr.innerHTML = `<td colspan="8" style="text-align: center; padding: 40px; color: var(--text-muted);">No Data Available for ${selectedMonth}</td>`;
            tbody.appendChild(tr);
        }
    }
}





// Compliance Calendar Logic
let calendarEvents = [];
let currentCalMonth = new Date().getMonth();
let currentCalYear = new Date().getFullYear();

function initCalendar() {
    // Process dates from the fetched calendarEvents JSON array
    if (calendarEvents && calendarEvents.length > 0) {
        calendarEvents.forEach(ev => {
            if (ev.Date) {
                const dateParts = ev.Date.split('-');
                if (dateParts.length === 3) {
                    const d = parseInt(dateParts[0], 10);
                    const monthNames = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
                    const m = monthNames.indexOf(dateParts[1]);
                    const y = 2000 + parseInt(dateParts[2], 10);
                    ev.parsedDate = new Date(y, m, d);
                }
            }
        });
    }
    
    const prevBtn = document.getElementById('prevMonthBtn');
    const nextBtn = document.getElementById('nextMonthBtn');
    const todayBtn = document.getElementById('todayBtn');
    
    if (prevBtn) prevBtn.addEventListener('click', () => {
        currentCalMonth--;
        if (currentCalMonth < 0) { currentCalMonth = 11; currentCalYear--; }
        renderCalendar();
    });
    
    if (nextBtn) nextBtn.addEventListener('click', () => {
        currentCalMonth++;
        if (currentCalMonth > 11) { currentCalMonth = 0; currentCalYear++; }
        renderCalendar();
    });
    
    if (todayBtn) todayBtn.addEventListener('click', () => {
        currentCalMonth = new Date().getMonth();
        currentCalYear = new Date().getFullYear();
        renderCalendar();
    });
    
    renderCalendar();

    // Export Calendar as Image
    const exportBtn = document.getElementById('exportCalendarBtn');
    if (exportBtn) {
        exportBtn.addEventListener('click', () => {
            const calendarContainer = document.querySelector('.calendar-container');
            if (calendarContainer && window.html2canvas) {
                exportBtn.innerHTML = '<i class="ph ph-spinner ph-spin"></i> Exporting...';
                
                html2canvas(calendarContainer, {
                    scale: 2,
                    backgroundColor: '#ffffff'
                }).then(canvas => {
                    const link = document.createElement('a');
                    const monthNames = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
                    link.download = `Compliance_Calendar_${monthNames[currentCalMonth]}_${currentCalYear}.png`;
                    link.href = canvas.toDataURL('image/png');
                    link.click();
                    
                    exportBtn.innerHTML = '<i class="ph ph-download-simple"></i> Export Image';
                }).catch(err => {
                    console.error("Export failed", err);
                    exportBtn.innerHTML = '<i class="ph ph-download-simple"></i> Export Failed';
                    setTimeout(() => exportBtn.innerHTML = '<i class="ph ph-download-simple"></i> Export Image', 3000);
                });
            } else if (!window.html2canvas) {
                alert("Export library is still loading. Please try again in a few seconds.");
            }
        });
    }
}

function renderCalendar() {
    const daysContainer = document.getElementById('calendarDays');
    const monthYearLbl = document.getElementById('calendarMonthYear');
    if (!daysContainer || !monthYearLbl) return;
    
    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    monthYearLbl.textContent = `${monthNames[currentCalMonth]} ${currentCalYear}`;
    
    daysContainer.innerHTML = '';
    
    const firstDay = new Date(currentCalYear, currentCalMonth, 1).getDay();
    const daysInMonth = new Date(currentCalYear, currentCalMonth + 1, 0).getDate();
    
    for (let i = 0; i < firstDay; i++) {
        const emptyDiv = document.createElement('div');
        emptyDiv.className = 'calendar-day empty';
        daysContainer.appendChild(emptyDiv);
    }
    
    for (let day = 1; day <= daysInMonth; day++) {
        const dayDiv = document.createElement('div');
        dayDiv.className = 'calendar-day';
        
        const dateLbl = document.createElement('div');
        dateLbl.className = 'calendar-date';
        dateLbl.textContent = day;
        
        // Highlight today
        const now = new Date();
        if (day === now.getDate() && currentCalMonth === now.getMonth() && currentCalYear === now.getFullYear()) {
            dateLbl.classList.add('today');
        }
        
        dayDiv.appendChild(dateLbl);
        
        const dayEvents = calendarEvents.filter(ev => 
            ev.parsedDate && 
            ev.parsedDate.getDate() === day && 
            ev.parsedDate.getMonth() === currentCalMonth && 
            ev.parsedDate.getFullYear() === currentCalYear
        );
        
        dayEvents.forEach(ev => {
            const evDiv = document.createElement('div');
            evDiv.className = 'calendar-event';
            
            const status = ev.Status ? ev.Status.toLowerCase() : '';
            if (status === 'done') evDiv.classList.add('event-done');
            else if (status === 'pending') evDiv.classList.add('event-pending');
            else if (status === 'overdue') evDiv.classList.add('event-overdue');
            else evDiv.classList.add('event-pending');
            
            evDiv.textContent = `${ev.Location || ''} - ${ev.Task}`;
            evDiv.title = `Task: ${ev.Task}\nLocation: ${ev.Location || 'N/A'}\nStatus: ${ev.Status}`;
            dayDiv.appendChild(evDiv);
        });
        
        daysContainer.appendChild(dayDiv);
    }
}


// --- Missing Render Functions Restored ---
let currentKpiCategory = null;

function renderKPIs() {
    if (typeof kpiExternalData === 'undefined') return;
    
    const lastUpdatedEl = document.getElementById('kpiLastUpdated');
    if (lastUpdatedEl && kpiExternalData.meta) lastUpdatedEl.textContent = kpiExternalData.meta.lastUpdated;
    
    const tabsContainer = document.getElementById('kpiCategoryTabs');
    if (!tabsContainer) return;
    tabsContainer.innerHTML = '';
    
    kpiExternalData.categories.forEach((cat, index) => {
        const btn = document.createElement('button');
        btn.className = `btn-secondary ${index === 0 ? 'active' : ''}`;
        btn.textContent = cat.title;
        btn.onclick = () => {
            document.querySelectorAll('#kpiCategoryTabs button').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            renderKPICategory(cat);
        };
        tabsContainer.appendChild(btn);
    });
    
    if (kpiExternalData.categories.length > 0) {
        renderKPICategory(kpiExternalData.categories[0]);
    }
}

function renderKPICategory(cat) {
    currentKpiCategory = cat;
    const titleEl = document.getElementById('kpiTableTitle');
    const descEl = document.getElementById('kpiTableDesc');
    if (titleEl) titleEl.textContent = cat.fullName;
    if (descEl) descEl.textContent = cat.description;
    
    const cardsContainer = document.getElementById('kpiCardsContainer');
    if (cardsContainer) {
        cardsContainer.innerHTML = '';
        let achievedCount = 0;
        let failedCount = 0;
        cat.kpis.forEach(kpi => {
            if (kpi.status === 'Achieved') achievedCount++;
            else failedCount++;
        });
        
        cardsContainer.innerHTML = `
            <div class="kpi-card glassmorphism">
                <h3>Total KPIs</h3>
                <div class="kpi-value">${cat.kpis.length}</div>
            </div>
            <div class="kpi-card glassmorphism">
                <h3>Achieved</h3>
                <div class="kpi-value" style="color: var(--accent-green);">${achievedCount}</div>
            </div>
            <div class="kpi-card glassmorphism">
                <h3>Failed / Pending</h3>
                <div class="kpi-value ${failedCount > 0 ? 'alert' : ''}">${failedCount}</div>
            </div>
        `;
    }
    
    const tbody = document.querySelector('#kpiDataTable tbody');
    if (tbody) {
        tbody.innerHTML = '';
        cat.kpis.forEach(kpi => {
            let badgeClass = 'warning';
            let badgeIcon = 'ph-warning';
            if (kpi.status === 'Achieved') { badgeClass = 'achieved'; badgeIcon = 'ph-check-circle'; }
            if (kpi.status === 'Failed') { badgeClass = 'failed'; badgeIcon = 'ph-warning-circle'; }
            
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td style="font-weight:600; width: 20%;">${kpi.name}</td>
                <td style="color: var(--text-muted); font-size: 13px; width: 35%;">${kpi.desc}</td>
                <td style="font-family: monospace; font-size: 13px;">${kpi.target}</td>
                <td style="font-weight:500;">${kpi.actual}</td>
                <td style="text-align: center;">
                    <span class="kpi-badge ${badgeClass}"><i class="ph ${badgeIcon}"></i> ${kpi.status}</span>
                </td>
            `;
            tbody.appendChild(tr);
        });
    }
}

function renderEIAGrid() {
    const grid = document.getElementById('eiaGrid');
    if (!grid) return;
    grid.innerHTML = '';
    
    if (typeof eiaData === 'undefined' || eiaData.length === 0) {
        grid.innerHTML = '<div style="text-align: center; padding: 50px;"><i class="ph-fill ph-folder-open" style="font-size: 5rem; color: var(--border-color);"></i><h2 style="margin-top: 20px; color: var(--text-muted);">No EIA reports available.</h2></div>';
        return;
    }
    
    let delay = 0.1;
    eiaData.forEach(doc => {
        const card = document.createElement('div');
        card.className = 'hub-card doc-card stagger-item';
        card.style.animationDelay = delay + 's';
        
        let buttonHTML = '';
        if (doc.files && Array.isArray(doc.files) && doc.files.length > 0) {
            doc.files.forEach((f, idx) => {
                const mt = idx === 0 ? '15px' : '8px';
                buttonHTML += `<button class="btn-secondary" style="width:100%; margin-top:${mt}; justify-content:flex-start;" onclick="window.open('${f.path}', '_blank')"><i class="ph ph-download"></i> Download ${f.name}</button>`;
            });
        } else if (doc.file && doc.file.trim() !== "") {
             buttonHTML = `<button class="btn-secondary" style="width:100%; margin-top:15px; justify-content:flex-start;" onclick="window.open('${doc.file}', '_blank')"><i class="ph ph-download"></i> Download</button>`;
        } else {
            buttonHTML = `<button class="btn-secondary" style="width:100%; margin-top:15px; justify-content:flex-start; opacity: 0.5; cursor: not-allowed;"><i class="ph ph-file-pdf"></i> No File</button>`;
        }
        
        let coverHTML = `<i class="ph-fill ph-file-pdf" style="font-size: 3rem; color: #e3000f; margin-bottom: 10px;"></i>`;
        if (doc.cover && doc.cover.trim() !== "") {
            coverHTML = `<img src="${doc.cover}" class="doc-cover" alt="Cover Image" />`;
        }
        
        card.innerHTML = `
            ${coverHTML}
            <h4>${doc.title}</h4>
            <p>Date: ${doc.date}</p>
            ${buttonHTML}
        `;
        
        grid.appendChild(card);
        delay += 0.1;
    });
}

function renderIncidentTable() {
    const tbody = document.getElementById('incidentTableBody');
    if (!tbody) return;
    tbody.innerHTML = '';
    
    if (typeof incidentData === 'undefined' || incidentData.length === 0) {
        const tr = document.createElement('tr');
        tr.innerHTML = '<td colspan="5" style="text-align:center; padding: 20px;">No incidents reported.</td>';
        tbody.appendChild(tr);
        return;
    }
    
    incidentData.forEach(inc => {
        const tr = document.createElement('tr');
        
        let badgeClass = 'warning';
        if (inc.status === 'Resolved') badgeClass = 'achieved';
        if (inc.status === 'Open') badgeClass = 'failed';
        
        let btnHTML = `<button class="btn-secondary" style="opacity: 0.5; cursor: not-allowed;"><i class="ph ph-file-pdf"></i> No File</button>`;
        if (inc.file && inc.file.trim() !== "") {
            btnHTML = `<button class="btn-secondary" onclick="window.open('${inc.file}', '_blank')"><i class="ph ph-download"></i> View Report</button>`;
        }
        
        tr.innerHTML = `
            <td style="font-weight:600;">${inc.id}</td>
            <td>${inc.date}</td>
            <td>${inc.topic}</td>
            <td><span class="kpi-badge ${badgeClass}">${inc.status}</span></td>
            <td>${btnHTML}</td>
        `;
        tbody.appendChild(tr);
    });
}


function renderGuidelines() {
    const container = document.getElementById('guidelineContainer');
    if (!container) return;
    
    container.innerHTML = '';
    
    if (typeof guidelineData === 'undefined' || guidelineData.length === 0) {
        container.innerHTML = '<div style="text-align: center; padding: 50px; width: 100%;"><i class="ph-fill ph-book-open" style="font-size: 5rem; color: var(--border-color);"></i><h2 style="margin-top: 20px; color: var(--text-muted);">No guidelines available.</h2></div>';
        return;
    }

    let globalDelay = 0.1;
    guidelineData.forEach(doc => {
        const card = document.createElement('div');
        card.className = 'hub-card doc-card stagger-item';
        card.style.animationDelay = globalDelay + 's';
        
        let buttonHTML = '';
        if (doc.file && doc.file.trim() !== "") {
            buttonHTML = `<button class="btn-secondary" style="width:100%; margin-top:15px; justify-content:center;" onclick="window.open('${doc.file}', '_blank')"><i class="ph ph-book-open"></i> Read</button>`;
        } else {
            buttonHTML = `<button class="btn-secondary" style="width:100%; margin-top:15px; justify-content:center; opacity: 0.5; cursor: not-allowed;"><i class="ph ph-book-open"></i> No File</button>`;
        }
        
        const icon = doc.icon || 'ph-book-bookmark';
        
        card.innerHTML = `
            <i class="ph-fill ${icon}" style="font-size: 3rem; color: var(--accent-orange); margin-bottom: 10px;"></i>
            <h4>${doc.title}</h4>
            <p>Updated: ${doc.updated}</p>
            ${buttonHTML}
        `;
        
        container.appendChild(card);
        globalDelay += 0.1;
    });
}

function renderLabReports() {
    const container = document.getElementById('labReportsContainer');
    if (!container) return;
    
    container.innerHTML = '';
    
    if (typeof labReportsData === 'undefined' || labReportsData.length === 0) {
        container.innerHTML = '<div style="text-align: center; padding: 50px;"><i class="ph-fill ph-folder-open" style="font-size: 5rem; color: var(--border-color);"></i><h2 style="margin-top: 20px; color: var(--text-muted);">No reports uploaded yet.</h2></div>';
        return;
    }
    
    const groupedData = {};
    labReportsData.forEach(doc => {
        const groupKey = `${doc.month} ${doc.year}`;
        if (!groupedData[groupKey]) {
            groupedData[groupKey] = [];
        }
        groupedData[groupKey].push(doc);
    });
    
    let globalDelay = 0.1;
    
    for (const [groupKey, docs] of Object.entries(groupedData)) {
        const header = document.createElement('div');
        header.className = 'month-group-header stagger-item';
        header.style.animationDelay = globalDelay + 's';
        header.innerHTML = `<h3><i class="ph-fill ph-calendar-blank" style="color: var(--accent-blue);"></i> ${groupKey}</h3>`;
        container.appendChild(header);
        globalDelay += 0.1;
        
        const grid = document.createElement('div');
        grid.className = 'hub-grid lab-reports-grid';
        grid.style.marginBottom = '30px';
        
        docs.forEach((doc) => {
            const card = document.createElement('div');
            card.className = 'hub-card doc-card stagger-item';
            card.style.animationDelay = globalDelay + 's';
            
            let buttonHTML = '';
            if (doc.files && Array.isArray(doc.files) && doc.files.length > 0) {
                doc.files.forEach((f, idx) => {
                    const mt = idx === 0 ? '15px' : '8px';
                    buttonHTML += `<button class="btn-secondary" style="width:100%; margin-top:${mt}; justify-content:flex-start;" onclick="window.open('${f.path}', '_blank')"><i class="ph ph-download"></i> Download ${f.name}</button>`;
                });
            } else if (doc.file && doc.file.trim() !== "") {
                 buttonHTML = `<button class="btn-secondary" style="width:100%; margin-top:15px; justify-content:flex-start;" onclick="window.open('${doc.file}', '_blank')"><i class="ph ph-download"></i> Download</button>`;
            } else {
                buttonHTML = `<button class="btn-secondary" style="width:100%; margin-top:15px; justify-content:flex-start; opacity: 0.5; cursor: not-allowed;"><i class="ph ph-file-pdf"></i> No File</button>`;
            }
            
            let coverHTML = `<i class="ph-fill ph-file-text" style="font-size: 3rem; color: var(--accent-green); margin-bottom: 10px;"></i>`;
            if (doc.cover && doc.cover.trim() !== "") {
                coverHTML = `<img src="${doc.cover}" class="doc-cover" alt="Cover Image" />`;
            }
            
            card.innerHTML = `
                ${coverHTML}
                <h4>${doc.title}</h4>
                <p>Uploaded: ${doc.date}</p>
                ${buttonHTML}
            `;
            
            grid.appendChild(card);
            globalDelay += 0.05;
        });
        
        container.appendChild(grid);
    }
}



// ==========================================
// DYNAMIC DATA LOADING (JSON)
// ==========================================
let eiaData = [];
let guidelineData = [];
let incidentData = [];
let monthlyKPIData = {};
let kpiExternalData = {};
let wasteData = [];
let wasteQuotaData = [];
let filteredWasteData = [];
let manualInventoryLogs = JSON.parse(localStorage.getItem('manualInventoryLogs')) || [];
let wasteTypeChartInstance = null;
let wasteMonthlyChartInstance = null;
let inventoryBarChartInstance = null;
let inventoryDonutChartInstance = null;
let dbFileHandle = null;

async function loadDataAndInitialize() {
    try {
        const t = Date.now();

        // 1. Fetch auxiliary JSONs
        const [eiaRes, incidentRes, monthlyKpiRes, kpiRes, calRes, guidelineRes, wasteRes, wasteQuotaRes] = await Promise.all([
            fetch(`data/eia_data.json?t=${t}`).then(res => res.json()),
            fetch(`data/incident_data.json?t=${t}`).then(res => res.json()),
            fetch(`data/monthly_kpi_data.json?t=${t}`).then(res => res.json()),
            fetch(`data/kpi_data.json?t=${t}`).then(res => res.json()),
            fetch(`data/calendar_data.json?t=${t}`).then(res => res.json()),
            fetch(`data/guideline_data.json?t=${t}`).then(res => res.json()),
            fetch(`data/waste_data.json?t=${t}`).then(res => res.json()),
            fetch(`data/waste_quota.json?t=${t}`).then(res => res.json()).catch(() => [])
        ]);

        eiaData = eiaRes;
        incidentData = incidentRes;
        monthlyKPIData = monthlyKpiRes;
        kpiExternalData = kpiRes;
        calendarEvents = calRes;
        guidelineData = guidelineRes;
        wasteData = wasteRes;
        wasteQuotaData = wasteQuotaRes;
        filteredWasteData = [...wasteData];

        // 2. Fetch the 11 measurement JSON files
        const measurementFiles = [
            'BOD.json', 'Chlorine Gas.json', 'COD.json', 'Free Chlorine.json',
            'Ground Water.json', 'HCl.json', 'NOx.json', 'Oil and Grease.json',
            'pH.json', 'TDS.json', 'TSS.json'
        ];

        const fetchPromises = measurementFiles.map(file => 
            fetch('data/' + file + `?t=${t}`).then(res => {
                if(!res.ok) throw new Error(`Failed to load ${file}`);
                return res.json();
            }).catch(e => {
                console.error(`Skipping ${file}:`, e);
                return [];
            })
        );

        const measurementResults = await Promise.all(fetchPromises);
        
        // Merge all arrays into window.environmentalData
        environmentalData = [];
        measurementResults.forEach(dataArray => {
            if (Array.isArray(dataArray)) {
                dataArray.forEach(row => {
                    // Convert ISO string back to Date object for filtering
                    if (row.DateObj) {
                        row.DateObj = new Date(row.DateObj);
                    }
                    environmentalData.push(row);
                });
            }
        });

        // Run initializers
        renderMonthlyKPIs();
        init();
        initRouter();
        initChatbot();
        initCalendar();
        renderKPIs();
        renderEIAGrid();
        renderIncidentTable();
        renderLabReports();
        renderGuidelines();
        setupWasteFilters();
        renderWasteDashboard();

    } catch (error) {
        console.error("Error loading JSON data:", error);
        alert("Error: " + error.message + "\n\n" + (error.stack ? error.stack.substring(0, 300) : ""));
    }
}

function renderWasteDashboard() {
    if (!filteredWasteData) return;

    // 1. Calculate KPIs
    let mswWaste = 0;
    let hazMatWaste = 0;
    let hazAnaWaste = 0;
    let nonHazWaste = 0;
    let recycleWaste = 0;

    filteredWasteData.forEach(w => {
        const t = w.type || w.waste_type || '';
        if (t === 'MSW' || t.includes('Municipal')) {
            mswWaste += w.quantity_tons || 0;
        } else if (t === 'Hazardous Material') {
            hazMatWaste += w.quantity_tons || 0;
        } else if (t === 'Hazard Analysis' || t === 'Hazardous') {
            hazAnaWaste += w.quantity_tons || 0;
        } else if (t === 'Recycle' || t === 'Recycle Waste') {
            recycleWaste += w.quantity_tons || 0;
        } else {
            nonHazWaste += w.quantity_tons || 0;
        }
    });

    let totalWaste = mswWaste + hazMatWaste + hazAnaWaste + nonHazWaste + recycleWaste;
    let recyclingRate = totalWaste > 0 ? ((recycleWaste / totalWaste) * 100).toFixed(1) : 0;

    const elMsw = document.getElementById('wasteMsw');
    const elHazMat = document.getElementById('wasteHazMat');
    const elHazAna = document.getElementById('wasteHazAna');
    const elNonHaz = document.getElementById('wasteNonHaz');
    const elRecycle = document.getElementById('wasteRecycled');
    const elTotal = document.getElementById('wasteTotal');

    if (elMsw) elMsw.innerText = mswWaste.toFixed(1) + ' Tons';
    if (elHazMat) elHazMat.innerText = hazMatWaste.toFixed(1) + ' Tons';
    if (elHazAna) elHazAna.innerText = hazAnaWaste.toFixed(1) + ' Tons';
    if (elNonHaz) elNonHaz.innerText = nonHazWaste.toFixed(1) + ' Tons';
    if (elRecycle) elRecycle.innerText = recycleWaste.toFixed(1) + ' Tons';
    if (elTotal) elTotal.innerText = totalWaste.toFixed(1) + ' Tons';

    // 1.5 Render Overview Donut Chart
    const ctxType = document.getElementById('wasteTypeChart');
    if (ctxType) {
        if (wasteTypeChartInstance) wasteTypeChartInstance.destroy();
        wasteTypeChartInstance = new Chart(ctxType, {
            type: 'doughnut',
            data: {
                labels: ['MSW', 'Hazardous Material', 'Hazard Analysis', 'Non-Hazardous', 'Recycle'],
                datasets: [{
                    data: [mswWaste, hazMatWaste, hazAnaWaste, nonHazWaste, recycleWaste],
                    backgroundColor: [
                        '#54a0ff', // MSW (Blue)
                        '#ffb142', // Hazardous Material (Orange)
                        '#ff6b6b', // Hazard Analysis (Red)
                        '#a4b0be', // Non-Haz (Gray)
                        '#1dd1a1'  // Recycle (Green)
                    ],
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'bottom' },
                    datalabels: {
                        formatter: (value, ctx) => {
                            let sum = 0;
                            let dataArr = ctx.chart.data.datasets[0].data;
                            dataArr.forEach(data => { sum += data; });
                            if (sum === 0 || value === 0) return '';
                            let percentage = (value * 100 / sum).toFixed(1) + "%";
                            return percentage;
                        },
                        color: '#fff',
                        font: { weight: 'bold' }
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                let label = context.label || '';
                                if (label) label += ': ';
                                if (context.parsed !== null) label += context.parsed + ' Tons';
                                return label;
                            }
                        }
                    }
                }
            },
            plugins: [ChartDataLabels]
        });
    }

    // 1.6 Render Quota Progress Bars & AI Insights
    const quotaContainer = document.getElementById('wasteQuotaContainer');
    const aiInsightText = document.getElementById('wasteAiInsightText');
    if (quotaContainer && wasteQuotaData && wasteQuotaData.length > 0) {
        
        // Aggregate actuals by waste_code and processor_id
        const actuals = {};
        filteredWasteData.forEach(w => {
            const key = `${w.waste_code}|${w.processor_id}`;
            actuals[key] = (actuals[key] || 0) + w.quantity_tons;
        });

        let highestUsageItem = null;
        let highestUsagePercent = 0;
        
        let tableHtml = `
        <div style="overflow-x: auto;">
            <table class="premium-table" style="width: 100%; min-width: 1200px;">
                <thead>
                    <tr>
                        <th>รหัสของเสีย</th>
                        <th>ชื่อของเสีย (ตามประกาศกระทรวงฯ)</th>
                        <th>ประเภท</th>
                        <th style="text-align: center;">รหัสทะเบียนโรงงาน (ผู้รับกำจัด/ผู้รับดำเนินการ)</th>
                        <th>ชื่อผู้รับกำจัด/ผู้รับดำเนินการ</th>
                        <th style="text-align: center;">รหัสกำจัด</th>
                        <th style="text-align: right;">ปริมาณอนุญาต (ตัน)</th>
                        <th style="text-align: right; width: 220px;">ปริมาณอนุญาตคงเหลือ (ตัน)</th>
                    </tr>
                </thead>
                <tbody>
        `;

        wasteQuotaData.forEach(q => {
            const quota = q.quota_tons;
            const key = `${q.waste_code}|${q.processor_id}`;
            const actual = actuals[key] || 0;
            const remaining = Math.max(0, quota - actual);
            const percent = Math.min((actual / quota) * 100, 100).toFixed(1);
            
            if (percent > highestUsagePercent) {
                highestUsagePercent = percent;
                highestUsageItem = q.description;
            }

            let colorClass = '#1dd1a1'; // Green
            let alertIcon = '';
            if (percent >= 90) {
                colorClass = '#e3000f'; // Red
                alertIcon = ' <span title="Critical: Quota exceeded 90%" style="color: #e3000f;">⚠️</span>';
            } else if (percent >= 70) {
                colorClass = '#eab308'; // Yellow
                alertIcon = ' <span title="Warning: Quota exceeded 70%" style="color: #eab308;">⚠️</span>';
            }

            tableHtml += `
                <tr>
                    <td style="color: var(--text-muted); font-size: 0.9em;">${q.waste_code || '-'}</td>
                    <td style="font-weight: 500; color: var(--text-main);">${q.description}${alertIcon}</td>
                    <td><span style="padding: 4px 8px; background: rgba(0,0,0,0.04); border-radius: 12px; font-size: 0.85em;">${q.type || '-'}</span></td>
                    <td style="text-align: center; color: var(--text-muted); font-size: 0.9em;">${q.processor_id || '-'}</td>
                    <td>${q.processor_name || '-'}</td>
                    <td style="text-align: center; font-weight: 500;">${q.disposal_code || '-'}</td>
                    <td style="text-align: right; font-weight: 600;">${quota.toLocaleString(undefined, {minimumFractionDigits: 1, maximumFractionDigits: 1})}</td>
                    <td style="text-align: right;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                            <span style="font-weight: 700; color: ${colorClass};">${remaining.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                            <span style="font-size: 0.75em; color: var(--text-muted); font-weight: 500;">${percent}% ใช้แล้ว</span>
                        </div>
                        <div style="width: 100%; height: 6px; background: rgba(0,0,0,0.06); border-radius: 3px; overflow: hidden; box-shadow: inset 0 1px 2px rgba(0,0,0,0.05);">
                            <div style="width: ${percent}%; height: 100%; background: linear-gradient(90deg, ${colorClass}cc, ${colorClass}); border-radius: 3px; transition: width 1s ease-in-out;"></div>
                        </div>
                    </td>
                </tr>
            `;
        });
        
        tableHtml += '</tbody></table></div>';
        quotaContainer.innerHTML = tableHtml;

        // Generate AI Insight
        if (aiInsightText) {
            if (highestUsagePercent >= 90) {
                aiInsightText.innerHTML = `âš ï¸ <b>Critical Warning:</b> <b>${highestUsageItem}</b> has reached ${highestUsagePercent}% of its annual legal quota. Immediate action required to prevent non-compliance.`;
                aiInsightText.style.color = 'var(--accent-red)';
            } else if (highestUsagePercent >= 70) {
                aiInsightText.innerHTML = `ðŸ’¡ <b>Suggestion:</b> <b>${highestUsageItem}</b> is at ${highestUsagePercent}% of its quota. Consider optimizing processes or requesting a quota expansion soon.`;
            } else {
                aiInsightText.innerHTML = `âœ… All waste categories are well within their approved annual quotas. The recycling rate is currently at ${recyclingRate}%. Great job maintaining environmental compliance!`;
            }
        }
    }

    // 2. Render Chart (Group by Month and Disposal Method)
    const ctx = document.getElementById('wasteChart');
    if (ctx) {
        const monthlyData = {};
        
        filteredWasteData.forEach(w => {
            const date = new Date(w.date);
            const month = date.toLocaleString('default', { month: 'short', year: 'numeric' });
            if (!monthlyData[month]) {
                monthlyData[month] = { MSW: 0, HazMat: 0, HazAna: 0, NonHaz: 0, Recycle: 0 };
            }
            
            const t = w.type || w.waste_type || '';
            if (t === 'MSW' || t.includes('Municipal')) {
                monthlyData[month].MSW += w.quantity_tons || 0;
            } else if (t === 'Hazardous Material') {
                monthlyData[month].HazMat += w.quantity_tons || 0;
            } else if (t === 'Hazard Analysis' || t === 'Hazardous') {
                monthlyData[month].HazAna += w.quantity_tons || 0;
            } else if (t === 'Recycle' || t === 'Recycle Waste') {
                monthlyData[month].Recycle += w.quantity_tons || 0;
            } else {
                monthlyData[month].NonHaz += w.quantity_tons || 0;
            }
        });

        // Sort months chronologically
        const labels = Object.keys(monthlyData).sort((a, b) => new Date(a) - new Date(b));
        
        const mswData = labels.map(l => monthlyData[l].MSW);
        const hazMatData = labels.map(l => monthlyData[l].HazMat);
        const hazAnaData = labels.map(l => monthlyData[l].HazAna);
        const nonHazData = labels.map(l => monthlyData[l].NonHaz);
        const recycleData = labels.map(l => monthlyData[l].Recycle);

        if (wasteMonthlyChartInstance) wasteMonthlyChartInstance.destroy();
        wasteMonthlyChartInstance = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: 'MSW',
                        data: mswData,
                        backgroundColor: '#54a0ff',
                    },
                    {
                        label: 'Hazardous Material',
                        data: hazMatData,
                        backgroundColor: '#ffb142',
                    },
                    {
                        label: 'Hazard Analysis',
                        data: hazAnaData,
                        backgroundColor: '#ff6b6b',
                    },
                    {
                        label: 'Non-Hazardous',
                        data: nonHazData,
                        backgroundColor: '#a4b0be',
                    },
                    {
                        label: 'Recycle',
                        data: recycleData,
                        backgroundColor: '#1dd1a1',
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    x: { stacked: true },
                    y: { stacked: true, title: { display: true, text: 'Tons' } }
                }
            }
        });
    }

    // 3. Render Table
    const tbody = document.getElementById('wasteTableBody');
    if (tbody) {
        tbody.innerHTML = '';
        // Sort by date descending
        const sortedData = [...filteredWasteData].sort((a, b) => new Date(b.date) - new Date(a.date));
        
        sortedData.forEach(w => {
            const tr = document.createElement('tr');
            
            let typeColor = '#a4b0be';
            let typeBg = 'rgba(164, 176, 190, 0.15)';
            const t = w.type || w.waste_type || '';
            if (t === 'MSW' || t.includes('Municipal')) {
                typeColor = '#54a0ff'; typeBg = 'rgba(84, 160, 255, 0.15)';
            } else if (t === 'Hazardous Material') {
                typeColor = '#ffb142'; typeBg = 'rgba(255, 177, 66, 0.15)';
            } else if (t === 'Hazard Analysis') {
                typeColor = '#ff6b6b'; typeBg = 'rgba(255, 107, 107, 0.15)';
            } else if (t === 'Recycle' || t === 'Recycle Waste') {
                typeColor = '#1dd1a1'; typeBg = 'rgba(29, 209, 161, 0.15)';
            }
            
            let typeBadge = `<span style="padding: 4px 8px; border-radius: 4px; background: ${typeBg}; color: ${typeColor}; font-size: 0.85em; font-weight: 500; white-space: nowrap;">${t || '-'}</span>`;

            tr.innerHTML = `
                <td style="padding: 10px 8px; border-bottom: 1px solid var(--border-color); color: var(--text-main); font-family: monospace; font-size: 0.9em; white-space: nowrap;">${w.ref_no || '-'}</td>
                <td style="padding: 10px 8px; border-bottom: 1px solid var(--border-color); color: var(--text-main); font-size: 0.9em; white-space: nowrap;">${w.date ? w.date.split(' ')[0] : '-'}</td>
                <td style="padding: 10px 8px; border-bottom: 1px solid var(--border-color); color: var(--text-main); font-size: 0.9em; white-space: nowrap;">${w.waste_code || '-'}</td>
                <td style="padding: 10px 8px; border-bottom: 1px solid var(--border-color); color: var(--text-main); font-size: 0.9em; min-width: 150px; line-height: 1.4;">${w.description || '-'}</td>
                <td style="padding: 10px 8px; border-bottom: 1px solid var(--border-color); color: var(--text-main); font-size: 0.9em; text-align: center; white-space: nowrap;">${w.disposal_code || '-'}</td>
                <td style="padding: 10px 8px; border-bottom: 1px solid var(--border-color); color: var(--text-main); font-size: 0.9em; text-align: center; white-space: nowrap;">${w.vehicle_reg || '-'}</td>
                <td style="padding: 10px 8px; border-bottom: 1px solid var(--border-color); color: var(--text-main); font-size: 0.9em; text-align: center; white-space: nowrap;">${w.vehicle_province || '-'}</td>
                <td style="padding: 10px 8px; border-bottom: 1px solid var(--border-color); color: var(--text-main); font-size: 0.9em; white-space: nowrap;">${typeBadge}</td>
                <td style="padding: 10px 8px; border-bottom: 1px solid var(--border-color); color: var(--text-main); font-size: 0.9em; white-space: nowrap;">${w.processor_id || '-'}</td>
                <td style="padding: 10px 8px; border-bottom: 1px solid var(--border-color); color: var(--text-main); font-size: 0.9em; min-width: 150px; line-height: 1.4;">${w.processor_name || '-'}</td>
                <td style="padding: 10px 8px; border-bottom: 1px solid var(--border-color); color: var(--text-main); font-size: 0.9em; text-align: right; font-weight: 600; white-space: nowrap;">${w.quantity_tons ? w.quantity_tons.toFixed(3) : '-'}</td>
            `;
            tbody.appendChild(tr);
        });
    }

    // 4. Generate and Render Waste Storage IN/OUT Logs
    renderManualInventoryTables();
}

document.addEventListener('DOMContentLoaded', () => {
    loadDataAndInitialize();
    initLanguageToggle();

    // --- Standards Module Logic ---
    const stdTabs = document.querySelectorAll('#stdCategoryTabs .kpi-tab');
    const stdContents = document.querySelectorAll('.std-content-tab');
    
    stdTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            // Remove active from all tabs
            stdTabs.forEach(t => t.classList.remove('active'));
            // Hide all contents
            stdContents.forEach(c => c.style.display = 'none');
            
            // Activate clicked tab
            tab.classList.add('active');
            const targetId = tab.getAttribute('data-std-tab');
            document.getElementById(targetId).style.display = 'block';
        });
    });

    const stdSearchInput = document.getElementById('stdSearchInput');
    if(stdSearchInput) {
        stdSearchInput.addEventListener('input', (e) => {
            const searchTerm = e.target.value.toLowerCase();
            const activeTabContent = document.querySelector('.std-content-tab[style*="display: block"]');
            if(activeTabContent) {
                const rows = activeTabContent.querySelectorAll('tbody tr');
                rows.forEach(row => {
                    const text = row.textContent.toLowerCase();
                    row.style.display = text.includes(searchTerm) ? '' : 'none';
                });
            } else {
                // If we want to search across all tabs, we'd loop through all rows in all .std-content-tab
                stdContents.forEach(content => {
                    const rows = content.querySelectorAll('tbody tr');
                    rows.forEach(row => {
                        const text = row.textContent.toLowerCase();
                        row.style.display = text.includes(searchTerm) ? '' : 'none';
                    });
                });
            }
        });
    }
    // ------------------------------
    fetchRealTimeAQI();
    setupInventoryModal();
});

function setupInventoryModal() {
    const modal = document.getElementById('inventoryModal');
    const btnOpen = document.getElementById('btnOpenInventoryModal');
    const btnClose = document.getElementById('btnCloseInventoryModal');
    const btnCancel = document.getElementById('btnCancelInventoryModal');
    const btnSave = document.getElementById('btnSaveInventoryModal');
    const selectWaste = document.getElementById('invWasteItem');
    const inputOther = document.getElementById('invWasteItemOther');

    if (!modal || !btnOpen) return;

    function populateDropdown() {
        if (!wasteData || !selectWaste) return;
        selectWaste.innerHTML = '<option value="">-- กรุณาเลือกรายการของเสีย --</option>';
        const uniqueItems = new Map();
        wasteData.forEach(w => {
            if (w.waste_code && w.description) {
                uniqueItems.set(w.waste_code, `${w.waste_code} - ${w.description}`);
            }
        });
        [...uniqueItems.keys()].sort().forEach(code => {
            const opt = document.createElement('option');
            opt.value = code;
            opt.textContent = uniqueItems.get(code);
            selectWaste.appendChild(opt);
        });
        
        // Add "Other" option
        const otherOpt = document.createElement('option');
        otherOpt.value = 'OTHER';
        otherOpt.textContent = 'อื่นๆ (Other)';
        selectWaste.appendChild(otherOpt);
    }

    const selectWasteType = document.getElementById('invWasteType');

    if (selectWaste && inputOther) {
        selectWaste.addEventListener('change', () => {
            if (selectWaste.value === 'OTHER') {
                inputOther.style.display = 'block';
                inputOther.focus();
                if (selectWasteType) selectWasteType.value = 'Other';
            } else {
                inputOther.style.display = 'none';
                inputOther.value = '';
                if (selectWasteType && typeof wasteData !== 'undefined') {
                    const wObj = wasteData.find(w => w.waste_code === selectWaste.value);
                    if (wObj && wObj.waste_type) {
                        let t = wObj.waste_type;
                        if (t === 'Hazardous Material' || t === 'Hazard Analysis') t = 'Hazardous';
                        if (t.includes('Municipal')) t = 'Municipal Solid Waste';
                        if (t.includes('Recycle')) t = 'Recycle';
                        selectWasteType.value = t;
                    }
                }
            }
        });
    }

    btnOpen.addEventListener('click', () => {
        populateDropdown();
        if (inputOther) {
            inputOther.style.display = 'none';
            inputOther.value = '';
        }
        modal.style.display = 'flex';
    });

    const closeModal = () => { modal.style.display = 'none'; };
    if (btnClose) btnClose.addEventListener('click', closeModal);
    if (btnCancel) btnCancel.addEventListener('click', closeModal);
    
    // Save logic
    if (btnSave) {
        btnSave.addEventListener('click', async () => {
            const trRadio = document.querySelector('input[name="invTransactionType"]:checked');
            const trType = trRadio ? trRadio.value : 'IN';
            const dateVal = document.getElementById('invDate').value;
            const selectWaste = document.getElementById('invWasteItem');
            const selectWasteType = document.getElementById('invWasteType');
            const wasteSelectVal = selectWaste ? selectWaste.value : '';
            const wasteTypeVal = selectWasteType ? selectWasteType.value : 'Unknown';
            const wasteOtherVal = document.getElementById('invWasteItemOther').value;
            const qtyVal = document.getElementById('invQuantity').value;
            const sourceVal = document.getElementById('invSource').value;

            if (!dateVal || !qtyVal || (!wasteSelectVal && wasteSelectVal !== 'OTHER')) {
                alert('กรุณากรอกข้อมูล วันที่, รายการของเสีย, และปริมาณ ให้ครบถ้วน');
                return;
            }

            let description = '';
            
            if (wasteSelectVal === 'OTHER') {
                if (!wasteOtherVal) {
                    alert('กรุณาระบุรายการของเสีย');
                    return;
                }
                description = wasteOtherVal;
            } else {
                const wObj = wasteData.find(w => w.waste_code === wasteSelectVal);
                if (wObj) {
                    description = `${wObj.waste_code} - ${wObj.description}`;
                }
            }

            manualInventoryLogs.push({
                id: Date.now() + Math.random(),
                date: dateVal,
                transaction: trType,
                description: description,
                type: wasteTypeVal,
                quantity: parseFloat(qtyVal) || 0,
                source_destination: sourceVal || '-'
            });

            await saveToDatabase();

            renderManualInventoryTables();
            closeModal();
            
            // Show toast or visual feedback on the button
            const mainBtn = document.getElementById('btnOpenInventoryModal');
            if (mainBtn) {
                const origText = mainBtn.innerHTML;
                mainBtn.innerHTML = '✔ บันทึกข้อมูลสำเร็จ!';
                mainBtn.style.background = 'var(--accent-green)';
                setTimeout(() => {
                    mainBtn.innerHTML = origText;
                    mainBtn.style.background = 'var(--accent-blue)';
                }, 2000);
            }
        });
    }
}

function renderManualInventoryTables() {
    const invTbody = document.getElementById('wasteInventoryTableBody');
    const netTbody = document.getElementById('wasteNetBalanceTableBody');
    
    if (!invTbody || !netTbody) return;
    
    if (typeof manualInventoryLogs === 'undefined' || manualInventoryLogs.length === 0) {
        invTbody.innerHTML = '<tr><td colspan="7" style="text-align: center; padding: 30px; color: var(--text-muted); font-style: italic;">ไม่มีข้อมูลการรับเข้า-จ่ายออก (No Data)</td></tr>';
        netTbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 30px; color: var(--text-muted); font-style: italic;">ไม่มีข้อมูลสินค้าคงคลัง (No Inventory Data)</td></tr>';
        return;
    }

    // Render IN/OUT Logs
    invTbody.innerHTML = '';
    const sortedLogs = [...manualInventoryLogs].sort((a, b) => new Date(b.date) - new Date(a.date));
    
    sortedLogs.forEach(log => {
        const tr = document.createElement('tr');
        
        let typeColor = '#a4b0be';
        let typeBg = 'rgba(164, 176, 190, 0.15)';
        if (log.type === 'Hazardous') { typeColor = '#ffb142'; typeBg = 'rgba(255, 177, 66, 0.15)'; }
        else if (log.type === 'Municipal Solid Waste' || log.type === 'Municiple Solid Waste') { typeColor = '#54a0ff'; typeBg = 'rgba(84, 160, 255, 0.15)'; }
        else if (log.type === 'Recycle Waste' || log.type === 'Recycle') { typeColor = '#eab308'; typeBg = 'rgba(234, 179, 8, 0.1)'; }
        
        let typeBadge = `<span style="padding: 4px 8px; border-radius: 4px; background: ${typeBg}; color: ${typeColor}; font-size: 0.85em; font-weight: 500;">${log.type}</span>`;
        
        let transBadge = log.transaction === 'IN' 
            ? '<span style="color: var(--accent-green); font-weight: bold;">&#8595; IN</span>'
            : '<span style="color: var(--accent-orange); font-weight: bold;">&#8593; OUT</span>';

        tr.innerHTML = `
            <td style="padding: 12px 20px; border-bottom: 1px solid var(--border-color); color: var(--text-main);">${log.date}</td>
            <td style="padding: 12px 20px; border-bottom: 1px solid var(--border-color); color: var(--text-main); text-align: center;">${transBadge}</td>
            <td style="padding: 12px 20px; border-bottom: 1px solid var(--border-color); color: var(--text-main);">${log.description}</td>
            <td style="padding: 12px 20px; border-bottom: 1px solid var(--border-color);">${typeBadge}</td>
            <td style="padding: 12px 20px; border-bottom: 1px solid var(--border-color); color: var(--text-main); text-align: right; font-weight: 500;">${log.quantity.toFixed(2)}</td>
            <td style="padding: 12px 20px; border-bottom: 1px solid var(--border-color); color: var(--text-muted);">${log.source_destination}</td>
            <td style="padding: 12px 20px; border-bottom: 1px solid var(--border-color); text-align: center;">
                <button onclick="deleteInventoryLog(${log.id})" style="background: none; border: none; color: var(--accent-red); cursor: pointer; padding: 4px; transition: transform 0.2s;" title="ลบข้อมูล" onmouseover="this.style.transform='scale(1.1)'" onmouseout="this.style.transform='scale(1)'">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                </button>
            </td>
        `;
        invTbody.appendChild(tr);
    });

    // Render Net Balance
    netTbody.innerHTML = '';
    const balances = {};
    manualInventoryLogs.forEach(log => {
        if (!balances[log.description]) {
            balances[log.description] = { type: log.type, in: 0, out: 0 };
        }
        if (log.transaction === 'IN') balances[log.description].in += log.quantity;
        if (log.transaction === 'OUT') balances[log.description].out += log.quantity;
    });

    Object.keys(balances).forEach(desc => {
        const b = balances[desc];
        const net = b.in - b.out;
        const tr = document.createElement('tr');
        
        let typeColor = '#a4b0be';
        let typeBg = 'rgba(164, 176, 190, 0.15)';
        if (b.type === 'Hazardous') { typeColor = '#ffb142'; typeBg = 'rgba(255, 177, 66, 0.15)'; }
        else if (b.type === 'Municipal Solid Waste' || b.type === 'Municiple Solid Waste') { typeColor = '#54a0ff'; typeBg = 'rgba(84, 160, 255, 0.15)'; }
        else if (b.type === 'Recycle Waste' || b.type === 'Recycle') { typeColor = '#eab308'; typeBg = 'rgba(234, 179, 8, 0.1)'; }
        
        let typeBadge = `<span style="padding: 4px 8px; border-radius: 4px; background: ${typeBg}; color: ${typeColor}; font-size: 0.85em; font-weight: 500;">${b.type}</span>`;
        
        tr.innerHTML = `
            <td style="padding: 12px 20px; border-bottom: 1px solid var(--border-color); color: var(--text-main); font-weight: 500;">${desc}</td>
            <td style="padding: 12px 20px; border-bottom: 1px solid var(--border-color);">${typeBadge}</td>
            <td style="padding: 12px 20px; border-bottom: 1px solid var(--border-color); color: var(--text-main); text-align: right;">${b.in.toFixed(2)}</td>
            <td style="padding: 12px 20px; border-bottom: 1px solid var(--border-color); color: var(--text-main); text-align: right;">${b.out.toFixed(2)}</td>
            <td style="padding: 12px 20px; border-bottom: 1px solid var(--border-color); text-align: right; font-weight: bold; color: ${net > 0 ? 'var(--accent-green)' : (net < 0 ? 'var(--accent-red)' : 'var(--text-main)')};">${net.toFixed(2)}</td>
        `;
        netTbody.appendChild(tr);
    });

    // Render Charts
    const labels = [];
    const dataVals = [];
    const catData = {};

    Object.keys(balances).forEach(desc => {
        const bal = balances[desc];
        const net = bal.in - bal.out;
        if (net > 0) {
            labels.push(desc);
            dataVals.push(net);
            catData[bal.type] = (catData[bal.type] || 0) + net;
        }
    });

    // Bar Chart (Net Balance by Item)
    const ctxBar = document.getElementById('inventoryBarChart');
    if (ctxBar) {
        if (inventoryBarChartInstance) inventoryBarChartInstance.destroy();
        inventoryBarChartInstance = new Chart(ctxBar, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Net Balance (Tons)',
                    data: dataVals,
                    backgroundColor: 'rgba(84, 160, 255, 0.7)',
                    borderColor: 'rgba(84, 160, 255, 1)',
                    borderWidth: 1,
                    borderRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                indexAxis: 'y',
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    x: { grid: { color: 'rgba(0,0,0,0.05)' } },
                    y: { grid: { display: false } }
                }
            }
        });
    }

    // Donut Chart (Net Balance by Category)
    const ctxDonut = document.getElementById('inventoryDonutChart');
    if (ctxDonut) {
        if (inventoryDonutChartInstance) inventoryDonutChartInstance.destroy();
        const donutLabels = Object.keys(catData);
        const donutVals = Object.values(catData);
        const donutColors = ['#ffb142', '#54a0ff', '#eab308', '#a4b0be', '#2ecc71', '#e74c3c'];
        
        inventoryDonutChartInstance = new Chart(ctxDonut, {
            type: 'doughnut',
            data: {
                labels: donutLabels,
                datasets: [{
                    data: donutVals,
                    backgroundColor: donutColors.slice(0, donutLabels.length),
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '70%',
                plugins: {
                    legend: { position: 'right' }
                }
            }
        });
    }
}

async function saveToDatabase() {
    if (dbFileHandle) {
        try {
            const writable = await dbFileHandle.createWritable();
            await writable.write(JSON.stringify(manualInventoryLogs, null, 4));
            await writable.close();
        } catch (err) {
            console.error('Save failed', err);
            alert('ไม่สามารถบันทึกข้อมูลลงไฟล์ได้ กรุณาตรวจสอบสิทธิ์การเข้าถึงไฟล์ หรือเลือกเชื่อมต่อไฟล์ใหม่อีกครั้ง');
        }
    }
    // Always backup to localStorage
    localStorage.setItem('manualInventoryLogs', JSON.stringify(manualInventoryLogs));
}

window.connectDatabase = async function() {
    try {
        [dbFileHandle] = await window.showOpenFilePicker({
            types: [{
                description: 'JSON Database',
                accept: {'application/json': ['.json']}
            }],
            multiple: false
        });
        
        // Read file
        const file = await dbFileHandle.getFile();
        const content = await file.text();
        
        // Parse and update logs
        manualInventoryLogs = JSON.parse(content || '[]');
        
        // Update UI
        const statusEl = document.getElementById('dbConnectionStatus');
        const cardEl = document.getElementById('dbConnectionCard');
        if (statusEl) {
            statusEl.textContent = `สถานะ: เชื่อมต่อแล้ว (${file.name})`;
            statusEl.style.color = 'var(--accent-green)';
        }
        if (cardEl) {
            cardEl.style.borderLeftColor = 'var(--accent-green)';
        }
        
        // Save to localStorage as backup
        localStorage.setItem('manualInventoryLogs', JSON.stringify(manualInventoryLogs));
        renderManualInventoryTables();
        
    } catch (err) {
        console.error(err);
        if (err.name !== 'AbortError') {
            alert('ไม่สามารถเชื่อมต่อไฟล์ฐานข้อมูลได้: ' + err.message);
        }
    }
};

window.deleteInventoryLog = async function(id) {
    const pwd = prompt('กรุณาใส่รหัสผ่านเพื่อยืนยันการลบข้อมูล (รหัสผ่านเริ่มต้น: 1234)');
    if (pwd === null) return; // Cancelled
    
    if (pwd === '1234') {
        if (confirm('รหัสผ่านถูกต้อง! คุณแน่ใจหรือไม่ว่าต้องการลบข้อมูลนี้?')) {
            manualInventoryLogs = manualInventoryLogs.filter(log => log.id !== id);
            await saveToDatabase();
            renderManualInventoryTables();
        }
    } else {
        alert('รหัสผ่านไม่ถูกต้อง! ระบบยกเลิกการลบข้อมูล');
    }
};

function initLanguageToggle() {
    const langToggleBtn = document.getElementById('langToggleBtn');
    if (langToggleBtn) {
        const cLang = typeof currentLang !== 'undefined' ? currentLang : 'en';
        langToggleBtn.textContent = cLang === 'en' ? 'EN' : 'TH';
        langToggleBtn.addEventListener('click', () => {
            if (typeof setLanguage === 'function') {
                const newLang = typeof currentLang !== 'undefined' && currentLang === 'en' ? 'th' : 'en';
                setLanguage(newLang);
                langToggleBtn.textContent = newLang === 'en' ? 'EN' : 'TH';
            }
        });
    }

    // Re-render JS-generated text when language changes
    document.addEventListener('languageChanged', (e) => {
        // Force re-render of chart and table
        const param = document.getElementById('paramFilter') ? document.getElementById('paramFilter').value : 'All';
        if (typeof allData !== 'undefined' && allData.length > 0) {
            updateKPIs(allData, param);
            updateChart(allData, param);
            updateTable(allData, param);
        }
    });
}

// --- REAL-TIME AQI BANNER ---
async function fetchRealTimeAQI() {
    try {
        // Rayong Coordinates
        const lat = 12.6814;
        const lon = 101.2816;
        
        const [aqiRes, weatherRes] = await Promise.all([
            fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=pm10,pm2_5,us_aqi`),
            fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=wind_speed_10m,wind_direction_10m`)
        ]);
        
        if (!aqiRes.ok || !weatherRes.ok) throw new Error("Failed to fetch AQI or Weather data");
        
        const data = await aqiRes.json();
        const weatherData = await weatherRes.json();
        
        const aqi = data.current.us_aqi;
        const pm25 = data.current.pm2_5;
        const pm10 = data.current.pm10;
        
        const windSpeed = weatherData.current.wind_speed_10m; // km/h
        const windDir = weatherData.current.wind_direction_10m; // degrees
        
        const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
        const dirStr = dirs[Math.round(windDir / 45) % 8];
        
        const aqiValueEl = document.getElementById('aqiValue');
        const pm25ValueEl = document.getElementById('pm25Value');
        const pm10ValueEl = document.getElementById('pm10Value');
        const windValueEl = document.getElementById('windValue');
        
        if (aqiValueEl) aqiValueEl.innerText = aqi;
        if (pm25ValueEl) pm25ValueEl.innerText = pm25 + ' µg/m³';
        if (pm10ValueEl) pm10ValueEl.innerText = pm10 + ' µg/m³';
        if (windValueEl) windValueEl.innerHTML = `<i class="ph-fill ph-navigation-arrow" style="transform: rotate(${windDir}deg); color: var(--accent-blue);"></i> <span style="font-size: 1.1rem;">${dirStr} ${windSpeed} km/h</span>`;
        
        const banner = document.getElementById('aqiBannerContainer');
        const icon = document.getElementById('aqiIcon');
        const statusText = document.getElementById('aqiStatusText');
        
        if (!banner || !icon || !statusText) return;

        let color = '#10b981'; // Green
        let status = 'Good - Air quality is satisfactory.';
        let iconHtml = '<i class="ph ph-wind"></i>';
        
        if (aqi > 150) {
            color = '#ef4444'; // Red
            status = 'Unhealthy - Everyone may begin to experience health effects.';
            iconHtml = '<i class="ph ph-warning"></i>';
        } else if (aqi > 100) {
            color = '#f97316'; // Orange
            status = 'Unhealthy for Sensitive Groups.';
            iconHtml = '<i class="ph ph-warning-circle"></i>';
        } else if (aqi > 50) {
            color = '#eab308'; // Yellow
            status = 'Moderate - Acceptable air quality.';
            iconHtml = '<i class="ph ph-cloud-fog"></i>';
        }
        
        let hex = color.replace('#', '');
        let r = parseInt(hex.substring(0,2), 16);
        let g = parseInt(hex.substring(2,4), 16);
        let b = parseInt(hex.substring(4,6), 16);
        
        banner.style.background = `linear-gradient(135deg, rgba(${r},${g},${b},0.1), rgba(${r},${g},${b},0.02))`;
        banner.style.borderColor = `rgba(${r},${g},${b},0.2)`;
        icon.style.background = color;
        icon.style.boxShadow = `0 4px 10px rgba(${r},${g},${b},0.3)`;
        icon.innerHTML = iconHtml;
        statusText.innerText = status;
        
    } catch (err) {
        console.error("AQI Fetch Error:", err);
        const statusText = document.getElementById('aqiStatusText');
        if (statusText) statusText.innerText = "Unable to load real-time air quality data.";
    }
}

function setupWasteFilters() {
    const btnApply = document.getElementById('btnApplyWasteFilter');
    const btnClear = document.getElementById('btnClearWasteFilter');
    const inputStart = document.getElementById('wasteFilterStart');
    const inputEnd = document.getElementById('wasteFilterEnd');
    const wasteCodeSelect = document.getElementById('wasteCodeFilter');
    const processorSelect = document.getElementById('wasteProcessorFilter');

    // Populate dropdowns
    if (wasteCodeSelect && processorSelect && wasteData) {
        const uniqueCodes = new Map();
        const uniqueProcessors = new Map();

        wasteData.forEach(w => {
            if (w.waste_code) uniqueCodes.set(w.waste_code, `${w.waste_code} - ${w.description || 'Unknown'}`);
            if (w.processor_id) uniqueProcessors.set(w.processor_id, `${w.processor_id} - ${w.processor_name || 'Unknown'}`);
        });

        // Sort by keys
        [...uniqueCodes.keys()].sort().forEach(val => {
            const opt = document.createElement('option');
            opt.value = val;
            opt.textContent = uniqueCodes.get(val);
            wasteCodeSelect.appendChild(opt);
        });

        [...uniqueProcessors.keys()].sort().forEach(val => {
            const opt = document.createElement('option');
            opt.value = val;
            opt.textContent = uniqueProcessors.get(val);
            processorSelect.appendChild(opt);
        });
    }

    let fpStart, fpEnd;
    if (window.flatpickr && window.monthSelectPlugin) {
        const fpOptions = {
            plugins: [
                new monthSelectPlugin({
                  shorthand: true,
                  dateFormat: "Y-m",
                  altFormat: "M Y"
                })
            ],
            disableMobile: "true"
        };
        if (inputStart) fpStart = flatpickr(inputStart, fpOptions);
        if (inputEnd) fpEnd = flatpickr(inputEnd, fpOptions);
    }

    if (btnApply) {
        btnApply.addEventListener('click', () => {
            const startVal = inputStart ? inputStart.value : '';
            const endVal = inputEnd ? inputEnd.value : '';
            const codeVal = wasteCodeSelect ? wasteCodeSelect.value : '';
            const procVal = processorSelect ? processorSelect.value : '';
            
            filteredWasteData = wasteData.filter(w => {
                let datePass = true;
                if (startVal || endVal) {
                    if (!w.date) return false;
                    const wDate = new Date(w.date);
                    const wYearMonth = wDate.getFullYear() + '-' + String(wDate.getMonth() + 1).padStart(2, '0');
                    if (startVal && endVal) datePass = wYearMonth >= startVal && wYearMonth <= endVal;
                    else if (startVal) datePass = wYearMonth >= startVal;
                    else if (endVal) datePass = wYearMonth <= endVal;
                }
                
                let codePass = true;
                if (codeVal) codePass = (w.waste_code === codeVal);
                
                let procPass = true;
                if (procVal) procPass = (w.processor_id === procVal);
                
                return datePass && codePass && procPass;
            });
            renderWasteDashboard();
        });
    }
    if (btnClear) {
        btnClear.addEventListener('click', () => {
            if (inputStart) inputStart.value = '';
            if (inputEnd) inputEnd.value = '';
            if (wasteCodeSelect) wasteCodeSelect.value = '';
            if (processorSelect) processorSelect.value = '';
            if (fpStart) fpStart.clear();
            if (fpEnd) fpEnd.clear();
            filteredWasteData = [...wasteData];
            renderWasteDashboard();
        });
    }
}

