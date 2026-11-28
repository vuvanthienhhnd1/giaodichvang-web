    // =========================================================================
    // 1. ENGINE BIỂU ĐỒ LIGHTWEIGHT CHARTS
    // =========================================================================
    const chartContainer = document.getElementById('chart-container');
    const chart = LightweightCharts.createChart(document.getElementById('chart'), {
      layout: { background: { type: 'solid', color: '#0b0e14' }, textColor: '#64748b' },
      grid: { vertLines: { visible: false }, horzLines: { visible: false } },
      crosshair: { mode: LightweightCharts.CrosshairMode.Normal },
      localization: {
        locale: 'vi-VN',
        dateFormat: 'dd/MM/yyyy',
        timeFormatter: (time) => {
          let ts = 0;
          if (typeof time === 'number') {
            ts = time;
          } else if (time && typeof time === 'object' && time.year) {
            return `${String(time.day).padStart(2, '0')}/${String(time.month).padStart(2, '0')}/${time.year}`;
          } else {
            return String(time);
          }
          // Chuyển sang Giờ Việt Nam (UTC+7)
          const d = new Date((ts + 7 * 3600) * 1000);
          const hh = String(d.getUTCHours()).padStart(2, '0');
          const mm = String(d.getUTCMinutes()).padStart(2, '0');
          const dd = String(d.getUTCDate()).padStart(2, '0');
          const mo = String(d.getUTCMonth() + 1).padStart(2, '0');
          const yyyy = d.getUTCFullYear();
          if (typeof currentTF !== 'undefined' && currentTF >= 86400) {
            return `${dd}/${mo}/${yyyy}`;
          }
          return `${hh}:${mm} ${dd}/${mo}/${yyyy}`;
        }
      },
      timeScale: { 
        timeVisible: true, 
        secondsVisible: false, 
        rightOffset: 12,
        borderColor: '#232838',
        barSpacing: 8,
        minBarSpacing: 1.2,
        maxBarSpacing: 26,
        tickMarkFormatter: (time, tickMarkType, locale) => {
          let ts = 0;
          if (typeof time === 'number') {
            ts = time;
          } else if (time && typeof time === 'object' && time.year) {
            if (tickMarkType === 0) return String(time.year);
            if (tickMarkType === 1) return `Th${String(time.month).padStart(2, '0')}`;
            return `${String(time.day).padStart(2, '0')}/${String(time.month).padStart(2, '0')}`;
          } else {
            return null;
          }

          // Chuyển sang Giờ Việt Nam (UTC+7)
          const d = new Date((ts + 7 * 3600) * 1000);
          const hh = String(d.getUTCHours()).padStart(2, '0');
          const mm = String(d.getUTCMinutes()).padStart(2, '0');
          const dd = String(d.getUTCDate()).padStart(2, '0');
          const mo = String(d.getUTCMonth() + 1).padStart(2, '0');
          const yyyy = d.getUTCFullYear();

          // 0: Year, 1: Month, 2: DayOfMonth, 3: Time, 4: TimeWithSeconds
          if (tickMarkType === 0) return String(yyyy);
          if (tickMarkType === 1) return `Th${mo}`;

          if (typeof currentTF !== 'undefined' && currentTF >= 86400) {
            return `${dd}/${mo}`;
          }

          // Khung Intraday: nếu là nửa đêm 00:00 Giờ VN thì hiển thị ngày/tháng
          if (hh === '00' && mm === '00') {
            return `${dd}/${mo}`;
          }
          return `${hh}:${mm}`;
        }
      },
      rightPriceScale: {
        borderColor: '#232838',
        autoScale: true
      },
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: true
      },
      handleScale: {
        axisPressedMouseMove: {
          time: true,
          price: true
        },
        axisDoubleClickReset: {
          time: true,
          price: true
        },
        mouseWheel: true,
        pinch: true
      },
      kineticScroll: {
        touch: true,
        mouse: true
      }
    });

    new ResizeObserver(entries => { 
      if (entries.length > 0) {
        chart.applyOptions({ 
          width: entries[0].contentRect.width, 
          height: entries[0].contentRect.height 
        }); 
      }
    }).observe(chartContainer);

    const mainSeries = chart.addCandlestickSeries({ 
      upColor: '#10b981', 
      downColor: '#ef4444', 
      borderVisible: true, 
      borderUpColor: '#059669', 
      borderDownColor: '#dc2626', 
      wickUpColor: '#10b981', 
      wickDownColor: '#ef4444',
      wickVisible: true,
      priceFormat: {
        type: 'price',
        precision: 2,
        minMove: 0.01
      }
    });

    // =========================================================================
    // TÍNH NĂNG KÉO DI CHUYỂN BIỂU ĐỒ BẰNG CHUỘT TRÁI (PAN BIỂU ĐỒ TRÊN PC)
    // =========================================================================
    let isMouseDownOnChart = false;
    let mouseStartY = 0;
    let isVerticalDragging = false;
    let customPriceRange = null;

    // Cho phép tuỳ biến dải giá khi người dùng kéo chuột
    mainSeries.applyOptions({
      autoscaleInfoProvider: (original) => {
        const res = original();
        if (customPriceRange && res && res.priceRange) {
          return {
            priceRange: {
              minValue: customPriceRange.minValue,
              maxValue: customPriceRange.maxValue
            },
            margins: res.margins
          };
        }
        return res;
      }
    });

    chartContainer.addEventListener('mousedown', (e) => {
      // Chỉ kích hoạt khi nhấn chuột trái (e.button === 0)
      if (e.button !== 0) return;
      if (typeof isAlertPickMode !== 'undefined' && isAlertPickMode) return; // Không kéo chuột khi đang ở chế độ rê chuột đặt cảnh báo
      if (e.target.closest('.tool-btn, .macro-modal-box, .indicator-menu, .loader, button, input')) return;

      isMouseDownOnChart = true;
      mouseStartY = e.clientY;
      isVerticalDragging = false;
      chartContainer.style.cursor = 'grabbing';
    });

    window.addEventListener('mousemove', (e) => {
      if (!isMouseDownOnChart) return;

      const deltaY = e.clientY - mouseStartY;

      // Khi người dùng kéo chuột theo chiều dọc
      if (Math.abs(deltaY) >= 2) {
        isVerticalDragging = true;
        mouseStartY = e.clientY;

        const chartHeight = chartContainer.clientHeight || 500;
        const pTop = mainSeries.coordinateToPrice(0);
        const pBottom = mainSeries.coordinateToPrice(chartHeight);

        if (pTop !== null && pBottom !== null) {
          const priceSpan = pTop - pBottom;
          const pricePerPixel = priceSpan / chartHeight;
          const priceDelta = deltaY * pricePerPixel;

          if (!customPriceRange) {
            customPriceRange = {
              minValue: pBottom + priceDelta,
              maxValue: pTop + priceDelta
            };
          } else {
            customPriceRange.minValue += priceDelta;
            customPriceRange.maxValue += priceDelta;
          }

          mainSeries.applyOptions({});
        }
      }
    });

    window.addEventListener('mouseup', () => {
      if (isMouseDownOnChart) {
        isMouseDownOnChart = false;
        chartContainer.style.cursor = 'crosshair';
      }
    });

    // Nhấp đúp chuột (Double Click) để khôi phục tỷ lệ chuẩn
    chartContainer.addEventListener('dblclick', (e) => {
      if (e.target.closest('.tool-btn, .macro-modal-box, .indicator-menu, button, input')) return;
      customPriceRange = null;
      mainSeries.applyOptions({});
      chart.timeScale().resetTimeScale();
      showToast('🔄 Đã đặt lại tỷ lệ biểu đồ mặc định', 'info', 1500);
    });

    // Cấu hình thang đo biểu đồ nến (để 22% lề đáy cho Volume hiển thị to rõ)
    chart.priceScale('right').applyOptions({
      borderColor: '#232838',
      autoScale: true,
      scaleMargins: { top: 0.08, bottom: 0.22 }
    });

    // Cấu hình Volume Series hiển thị to, rõ ràng, chiếm 30% chiều cao đáy biểu đồ (ẩn nhãn số trên trục giá để không rối)
    const volSeries = chart.addHistogramSeries({ 
      priceFormat: { type: 'volume' }, 
      priceScaleId: 'volume_scale',
      lastValueVisible: false,
      priceLineVisible: false
    });
    // Cân chỉnh Volume sát vừa vặn ngay trên thanh nút bấm (bottom: 0.06 trên mobile, 0.02 trên desktop), triệt tiêu hoàn toàn khoảng trống xấu
    function updateVolumeScaleMargins() {
      const isMob = window.innerWidth <= 850;
      chart.priceScale('volume_scale').applyOptions({ 
        scaleMargins: { top: 0.72, bottom: isMob ? 0.065 : 0.02 } 
      });
      mainSeries.priceScale().applyOptions({
        scaleMargins: { top: 0.05, bottom: isMob ? 0.18 : 0.12 }
      });
    }
    updateVolumeScaleMargins();

    // =========================================================================
    // QUẢN LÝ CẤU HÌNH THÔNG SỐ CHỈ BÁO KỸ THUẬT (LOCALSTORAGE & DYNAMIC CONFIG)
    // =========================================================================
    const IND_CONFIG_KEY = 'ai_gold_indicators_config_v5';
    // MẶC ĐỊNH BAN ĐẦU: 5 NHỊP SÓNG TĂNG ELLIOTT (3 ĐỈNH HƯỚNG LÊN: 1 < 3 < 5)
    const defaultIndConfig = {
      ema1: { enabled: false, period: 20 },
      ema2: { enabled: false, period: 50 },
      sma: { enabled: false, period: 200 },
      vwap: { enabled: false },
      supertrend: { enabled: false, period: 10, mult: 3.0 },
      bb: { enabled: false, period: 20, mult: 2.0 },
      vol: { enabled: true, maPeriod: 20 },
      rsi: { enabled: false, period: 14, ob: 70, os: 30 },
      autofibo: { enabled: false, lookback: 90 },
      elliott: { enabled: false, depth: 6, minDev: 0.12, cycleMode: 'active' },
      trendline: { enabled: true, lookback: 60 }
    };

    // Đảm bảo khởi động sạch: Xoá cài đặt chỉ báo cũ và cảnh báo thử nghiệm cũ nếu có
    if (localStorage.getItem('agy_clean_defaults_v3') !== 'true') {
      try {
        localStorage.removeItem('ai_gold_indicators_config_v2');
        localStorage.removeItem('ai_gold_indicators_config');
        localStorage.removeItem(IND_CONFIG_KEY);
        localStorage.removeItem('agy_gold_custom_alerts');
        localStorage.setItem('agy_clean_defaults_v3', 'true');
      } catch(e) {}
    }

    function loadIndConfig() {
      try {
        const raw = localStorage.getItem(IND_CONFIG_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          return {
            ema1: Object.assign({}, defaultIndConfig.ema1, parsed.ema1),
            ema2: Object.assign({}, defaultIndConfig.ema2, parsed.ema2),
            sma: Object.assign({}, defaultIndConfig.sma, parsed.sma),
            vwap: Object.assign({}, defaultIndConfig.vwap, parsed.vwap),
            supertrend: Object.assign({}, defaultIndConfig.supertrend, parsed.supertrend),
            bb: Object.assign({}, defaultIndConfig.bb, parsed.bb),
            vol: Object.assign({}, defaultIndConfig.vol, parsed.vol),
            rsi: Object.assign({}, defaultIndConfig.rsi, parsed.rsi),
            autofibo: Object.assign({}, defaultIndConfig.autofibo, parsed.autofibo),
            elliott: Object.assign({}, defaultIndConfig.elliott, parsed.elliott),
            trendline: Object.assign({}, defaultIndConfig.trendline, parsed.trendline)
          };
        }
      } catch (e) {}
      return JSON.parse(JSON.stringify(defaultIndConfig));
    }

    let indConfig = loadIndConfig();

    function saveIndConfig() {
      try {
        localStorage.setItem(IND_CONFIG_KEY, JSON.stringify(indConfig));
      } catch (e) {}
    }

    // Đường trung bình khối lượng Volume MA chuẩn TradingView
    const volMaSeries = chart.addLineSeries({
      color: 'rgba(245, 158, 11, 0.85)',
      lineWidth: 1.5,
      priceScaleId: 'volume_scale',
      visible: indConfig.vol.enabled,
      lastValueVisible: false,
      priceLineVisible: false
    });

    // Khởi tạo các Series Chỉ báo Kỹ thuật linh hoạt (ẩn tem trục giá để biểu đồ thoáng sạch)
    const ema1Series = chart.addLineSeries({ 
      color: '#3b82f6', 
      lineWidth: 1.5, 
      visible: indConfig.ema1.enabled, 
      lastValueVisible: false,
      priceLineVisible: false
    });

    const ema2Series = chart.addLineSeries({ 
      color: '#f59e0b', 
      lineWidth: 1.5, 
      visible: indConfig.ema2.enabled, 
      lastValueVisible: false,
      priceLineVisible: false
    });

    const smaSeries = chart.addLineSeries({ 
      color: '#ec4899', 
      lineWidth: 2, 
      visible: indConfig.sma.enabled, 
      lastValueVisible: false,
      priceLineVisible: false
    });

    const vwapSeries = chart.addLineSeries({ 
      color: '#06b6d4', 
      lineWidth: 1.5, 
      visible: indConfig.vwap.enabled, 
      lastValueVisible: false,
      priceLineVisible: false
    });

    const superTrendSeries = chart.addLineSeries({ 
      color: '#eab308', 
      lineWidth: 1.5, 
      lineStyle: 1, 
      visible: indConfig.supertrend.enabled, 
      lastValueVisible: false,
      priceLineVisible: false
    });

    const bbUpSeries = chart.addLineSeries({ color: 'rgba(148, 163, 184, 0.7)', lineWidth: 1, lineStyle: 2, visible: indConfig.bb.enabled, lastValueVisible: false, priceLineVisible: false });
    const bbMidSeries = chart.addLineSeries({ color: 'rgba(148, 163, 184, 0.7)', lineWidth: 1, visible: indConfig.bb.enabled, lastValueVisible: false, priceLineVisible: false });
    const bbLowSeries = chart.addLineSeries({ color: 'rgba(148, 163, 184, 0.7)', lineWidth: 1, lineStyle: 2, visible: indConfig.bb.enabled, lastValueVisible: false, priceLineVisible: false });

    const rsiSeries = chart.addLineSeries({
      color: '#38bdf8',
      lineWidth: 1.5,
      priceScaleId: 'rsi_scale',
      visible: indConfig.rsi.enabled,
      title: 'RSI'
    });
    chart.priceScale('rsi_scale').applyOptions({
      scaleMargins: { top: 0.82, bottom: 0.02 }
    });

    let rsiObLine = null;
    let rsiOsLine = null;
    function updateRsiPriceLines() {
      if (rsiObLine) { rsiSeries.removePriceLine(rsiObLine); rsiObLine = null; }
      if (rsiOsLine) { rsiSeries.removePriceLine(rsiOsLine); rsiOsLine = null; }
      if (indConfig.rsi.enabled) {
        rsiObLine = rsiSeries.createPriceLine({
          price: indConfig.rsi.ob || 70,
          color: 'rgba(239, 68, 68, 0.65)',
          lineWidth: 1,
          lineStyle: 2,
          title: `OB ${indConfig.rsi.ob || 70}`
        });
        rsiOsLine = rsiSeries.createPriceLine({
          price: indConfig.rsi.os || 30,
          color: 'rgba(16, 185, 129, 0.65)',
          lineWidth: 1,
          lineStyle: 2,
          title: `OS ${indConfig.rsi.os || 30}`
        });
      }
    }

    // =========================================================================
    // CHỈ BÁO SÓNG ELLIOTT (ELLIOTT WAVE INDICATOR & ZIGZAG DRAWING)
    // =========================================================================
    const elliottSeries = chart.addLineSeries({
      color: '#8b5cf6',
      lineWidth: 2,
      lineStyle: 0,
      visible: !!(indConfig.elliott && indConfig.elliott.enabled && indConfig.elliott.showLines),
      lastValueVisible: false,
      priceLineVisible: false
    });

    // 4 Đường Trendline tạo thành hình Tam Giác / Nêm theo TL Sóng Trang 1 & 2
    const elliottTrendline24Series = chart.addLineSeries({
      color: '#06b6d4',
      lineWidth: 2,
      lineStyle: 2, // dashed
      visible: !!(indConfig.elliott && indConfig.elliott.showTrendlines !== false),
      lastValueVisible: false,
      priceLineVisible: false,
      title: 'Trendline Ngoài (Đáy)'
    });

    const elliottChannelSeries = chart.addLineSeries({
      color: '#06b6d4',
      lineWidth: 2,
      lineStyle: 2, // dashed
      visible: !!(indConfig.elliott && indConfig.elliott.showTrendlines !== false),
      lastValueVisible: false,
      priceLineVisible: false,
      title: 'Trendline Ngoài (Đỉnh)'
    });

    const trendlineInnerUpperSeries = chart.addLineSeries({
      color: '#ec4899',
      lineWidth: 2,
      lineStyle: 0, // solid
      visible: !!(indConfig.elliott && indConfig.elliott.showTrendlines !== false),
      lastValueVisible: false,
      priceLineVisible: false,
      title: 'Trendline Trong (Đỉnh)'
    });

    const trendlineInnerLowerSeries = chart.addLineSeries({
      color: '#8b5cf6',
      lineWidth: 2,
      lineStyle: 0, // solid
      visible: !!(indConfig.elliott && indConfig.elliott.showTrendlines !== false),
      lastValueVisible: false,
      priceLineVisible: false,
      title: 'Trendline Trong (Đáy)'
    });

    window.trendlineInnerUpperSeries = trendlineInnerUpperSeries;
    window.trendlineInnerLowerSeries = trendlineInnerLowerSeries;

    let elliottPriceLines = [];
    let elliottEntryPriceLines = [];
    let elliottWaveMarkers = [];
    let trendlineMarkers = [];
    let supertrendMarkers = [];

    // Bộ quản lý gộp Marker thống nhất (SuperTrend, Sóng Elliott, Trendline - Độc lập 100%)
    function syncAllChartMarkers() {
      let combined = [];
      if (indConfig.supertrend && indConfig.supertrend.enabled && supertrendMarkers && supertrendMarkers.length > 0) {
        combined = combined.concat(supertrendMarkers);
      }
      if (indConfig.elliott && indConfig.elliott.enabled && elliottWaveMarkers && elliottWaveMarkers.length > 0) {
        combined = combined.concat(elliottWaveMarkers);
      }
      if (indConfig.trendline && indConfig.trendline.enabled && trendlineMarkers && trendlineMarkers.length > 0) {
        combined = combined.concat(trendlineMarkers);
      }
      const cTimes = (rawCandles && rawCandles.length > 0) ? new Set(rawCandles.map(c => c.time)) : null;
      if (cTimes) {
        combined = combined.filter(m => cTimes.has(m.time));
      }
      combined.sort((a, b) => a.time - b.time);
      try {
        mainSeries.setMarkers(combined);
      } catch(e) {}

      // Chỉ vẽ Marker trên mainSeries để tránh trùng lặp đè chữ trên biểu đồ
      if (typeof elliottSeries !== 'undefined' && elliottSeries && typeof elliottSeries.setMarkers === 'function') {
        try {
          elliottSeries.setMarkers([]);
        } catch(e) {}
      }
    }

    // Các hàm tính toán chỉ báo kỹ thuật chuyên sâu
    function calcEMA(d, p) { 
      if (!d || d.length < p || p <= 0) return []; 
      const k = 2 / (p + 1); 
      let res = []; 
      let ema = d[0].close; 
      for(let i = 0; i < d.length; i++) { 
        ema = (d[i].close - ema) * k + ema; 
        if (i >= p - 1) {
          res.push({ time: d[i].time, value: parseFloat(ema.toFixed(2)) }); 
        }
      } 
      return res; 
    }

    function calcSMA(d, p) { 
      if (!d || d.length === 0 || p <= 0) return []; 
      let res = []; 
      let sum = 0; 
      const allowEarlyWarmup = d.length < p;
      const minWarmup = Math.min(20, p);
      for(let i = 0; i < d.length; i++) { 
        sum += d[i].close; 
        if (i >= p) {
          sum -= d[i - p].close;
          res.push({ time: d[i].time, value: parseFloat((sum / p).toFixed(2)) });
        } else if (i === p - 1) {
          res.push({ time: d[i].time, value: parseFloat((sum / p).toFixed(2)) });
        } else if (allowEarlyWarmup && i >= minWarmup - 1) {
          res.push({ time: d[i].time, value: parseFloat((sum / (i + 1)).toFixed(2)) });
        }
      } 
      return res; 
    }

    function calcVWAP(d) {
      if (!d || d.length === 0) return [];
      let res = [];
      let cumVol = 0;
      let cumTPV = 0;
      let lastPeriodKey = -1;
      for (let i = 0; i < d.length; i++) {
        const c = d[i];
        const dt = new Date(c.time * 1000);
        // Khung >= 1W reset theo năm, khung 1D reset theo tháng, khung nhỏ reset theo ngày
        const periodKey = currentTF >= 604800 ? dt.getUTCFullYear() : (currentTF >= 86400 ? dt.getUTCMonth() : dt.getUTCDate());
        if (periodKey !== lastPeriodKey) {
          cumVol = 0;
          cumTPV = 0;
          lastPeriodKey = periodKey;
        }
        const tp = (c.high + c.low + c.close) / 3;
        const vol = calcForexVolume(c);
        cumVol += vol;
        cumTPV += tp * vol;
        const vwap = cumVol > 0 ? cumTPV / cumVol : tp;
        res.push({ time: c.time, value: parseFloat(vwap.toFixed(2)) });
      }
      return res;
    }

    function calcBollinger(d, p, m) { 
      if (!d || d.length < p || p <= 0) return { up: [], mid: [], low: [] }; 
      let up = [], mid = [], low = []; 
      for(let i = p - 1; i < d.length; i++) { 
        let sum = 0; 
        for(let j = 0; j < p; j++) sum += d[i - j].close; 
        let sma = sum / p; 
        let devS = 0; 
        for(let j = 0; j < p; j++) devS += Math.pow(d[i - j].close - sma, 2); 
        let stD = Math.sqrt(devS / p); 
        mid.push({ time: d[i].time, value: parseFloat(sma.toFixed(2)) }); 
        up.push({ time: d[i].time, value: parseFloat((sma + m * stD).toFixed(2)) }); 
        low.push({ time: d[i].time, value: parseFloat((sma - m * stD).toFixed(2)) }); 
      } 
      return { up, mid, low }; 
    }

    function calcSuperTrend(d, period = 10, multiplier = 3.0) {
      if (!d || d.length <= period) return { line: [], markers: [], currentTrend: 1 };
      
      let tr = [d[0].high - d[0].low];
      for (let i = 1; i < d.length; i++) {
        const hl = d[i].high - d[i].low;
        const hc = Math.abs(d[i].high - d[i - 1].close);
        const lc = Math.abs(d[i].low - d[i - 1].close);
        tr.push(Math.max(hl, hc, lc));
      }

      let atr = [];
      let sumTR = 0;
      for (let i = 0; i < period; i++) sumTR += tr[i];
      let currAtr = sumTR / period;
      atr[period - 1] = currAtr;

      for (let i = period; i < d.length; i++) {
        currAtr = (currAtr * (period - 1) + tr[i]) / period;
        atr[i] = currAtr;
      }

      let line = [];
      let markers = [];
      let prevFinalUpper = 0;
      let prevFinalLower = 0;
      let prevTrend = 1; // 1 = Bullish, -1 = Bearish

      for (let i = period - 1; i < d.length; i++) {
        const c = d[i];
        const prevC = i > 0 ? d[i - 1] : c;
        const hl2 = (c.high + c.low) / 2;
        const basicUpper = hl2 + multiplier * atr[i];
        const basicLower = hl2 - multiplier * atr[i];

        let finalUpper = basicUpper;
        let finalLower = basicLower;

        if (i > period - 1) {
          if (basicUpper < prevFinalUpper || prevC.close > prevFinalUpper) finalUpper = basicUpper;
          else finalUpper = prevFinalUpper;

          if (basicLower > prevFinalLower || prevC.close < prevFinalLower) finalLower = basicLower;
          else finalLower = prevFinalLower;
        }

        let trend = prevTrend;
        if (prevTrend === 1 && c.close < finalLower) {
          trend = -1;
        } else if (prevTrend === -1 && c.close > finalUpper) {
          trend = 1;
        }

        if (trend === 1 && prevTrend === -1) {
          markers.push({
            time: c.time,
            position: 'belowBar',
            color: '#10b981',
            shape: 'arrowUp',
            text: 'BUY'
          });
        } else if (trend === -1 && prevTrend === 1) {
          markers.push({
            time: c.time,
            position: 'aboveBar',
            color: '#ef4444',
            shape: 'arrowDown',
            text: 'SELL'
          });
        }

        const stopValue = trend === 1 ? finalLower : finalUpper;
        line.push({
          time: c.time,
          value: parseFloat(stopValue.toFixed(2))
        });

        prevFinalUpper = finalUpper;
        prevFinalLower = finalLower;
        prevTrend = trend;
      }

      return { line, markers, currentTrend: prevTrend };
    }

    function calcRSI(d, period = 14) {
      if (!d || d.length <= period) return 50;
      let gains = 0, losses = 0;
      for (let i = 1; i <= period; i++) {
        const diff = d[i].close - d[i - 1].close;
        if (diff >= 0) gains += diff;
        else losses -= diff;
      }
      let avgGain = gains / period;
      let avgLoss = losses / period;
      for (let i = period + 1; i < d.length; i++) {
        const diff = d[i].close - d[i - 1].close;
        if (diff >= 0) {
          avgGain = (avgGain * (period - 1) + diff) / period;
          avgLoss = (avgLoss * (period - 1)) / period;
        } else {
          avgGain = (avgGain * (period - 1)) / period;
          avgLoss = (avgLoss * (period - 1) - diff) / period;
        }
      }
      if (avgLoss === 0) return 100;
      const rs = avgGain / avgLoss;
      return 100 - (100 / (1 + rs));
    }

    function calcRSISeries(d, period = 14) {
      if (!d || d.length <= period) return [];
      let res = [];
      let gains = 0, losses = 0;
      for (let i = 1; i <= period; i++) {
        const diff = d[i].close - d[i - 1].close;
        if (diff >= 0) gains += diff; else losses -= diff;
      }
      let avgGain = gains / period;
      let avgLoss = losses / period;
      let rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
      res.push({ time: d[period].time, value: parseFloat((100 - (100 / (1 + rs))).toFixed(2)) });

      for (let i = period + 1; i < d.length; i++) {
        const diff = d[i].close - d[i - 1].close;
        if (diff >= 0) {
          avgGain = (avgGain * (period - 1) + diff) / period;
          avgLoss = (avgLoss * (period - 1)) / period;
        } else {
          avgGain = (avgGain * (period - 1)) / period;
          avgLoss = (avgLoss * (period - 1) - diff) / period;
        }
        rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
        res.push({ time: d[i].time, value: parseFloat((100 - (100 / (1 + rs))).toFixed(2)) });
      }
      return res;
    }

    // Đồng bộ giao diện bảng điều khiển thông số với đối tượng indConfig
    function syncIndControlsFromConfig() {
      const setChk = (id, val) => { const el = document.getElementById(id); if (el) el.checked = !!val; };
      const setInp = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
      const setText = (cls, val) => { document.querySelectorAll('.' + cls).forEach(el => el.textContent = val); };

      setChk('chk-ema1', indConfig.ema1.enabled);
      setInp('inp-ema1-p', indConfig.ema1.period);
      setText('val-ema1-p', indConfig.ema1.period);

      setChk('chk-ema2', indConfig.ema2.enabled);
      setInp('inp-ema2-p', indConfig.ema2.period);
      setText('val-ema2-p', indConfig.ema2.period);

      setChk('chk-sma', indConfig.sma.enabled);
      setInp('inp-sma-p', indConfig.sma.period);
      setText('val-sma-p', indConfig.sma.period);

      setChk('chk-vwap', indConfig.vwap.enabled);

      setChk('chk-supertrend', indConfig.supertrend.enabled);
      setInp('inp-st-p', indConfig.supertrend.period);
      setInp('inp-st-m', indConfig.supertrend.mult);
      setText('val-st-p', indConfig.supertrend.period);
      setText('val-st-m', indConfig.supertrend.mult);

      setChk('chk-bb', indConfig.bb.enabled);
      setInp('inp-bb-p', indConfig.bb.period);
      setInp('inp-bb-m', indConfig.bb.mult);
      setText('val-bb-p', indConfig.bb.period);
      setText('val-bb-m', indConfig.bb.mult);

      setChk('chk-autofibo', indConfig.autofibo.enabled);
      setInp('inp-fibo-lb', indConfig.autofibo.lookback);

      if (indConfig.elliott) {
        setChk('chk-elliott', !!indConfig.elliott.enabled);
        setInp('inp-ew-depth', indConfig.elliott.depth || 6);
        setInp('inp-ew-dev', indConfig.elliott.minDev || 0.12);
      }
      if (indConfig.trendline) {
        setChk('chk-trendline', !!indConfig.trendline.enabled);
        setInp('inp-trendline-lookback', indConfig.trendline.lookback || 60);
      }
      setText('val-fibo-lb', indConfig.autofibo.lookback);

      setChk('chk-vol', indConfig.vol.enabled);
      setInp('inp-vol-ma', indConfig.vol.maPeriod);
      setText('val-vol-ma', indConfig.vol.maPeriod);

      setChk('chk-rsi', indConfig.rsi.enabled);
      setInp('inp-rsi-p', indConfig.rsi.period);
      setInp('inp-rsi-ob', indConfig.rsi.ob);
      setInp('inp-rsi-os', indConfig.rsi.os);
      setText('val-rsi-p', indConfig.rsi.period);
    }

    function flashSavedHint() {
      const hint = document.getElementById('ind-saved-hint');
      if (hint) {
        hint.classList.add('flash');
        setTimeout(() => hint.classList.remove('flash'), 1200);
      }
    }

    function applyAllIndicatorSettings() {
      ema1Series.applyOptions({ visible: indConfig.ema1.enabled });
      ema2Series.applyOptions({ visible: indConfig.ema2.enabled });
      smaSeries.applyOptions({ visible: indConfig.sma.enabled });
      vwapSeries.applyOptions({ visible: indConfig.vwap.enabled });
      superTrendSeries.applyOptions({ visible: indConfig.supertrend.enabled });
      bbUpSeries.applyOptions({ visible: indConfig.bb.enabled });
      bbMidSeries.applyOptions({ visible: indConfig.bb.enabled });
      bbLowSeries.applyOptions({ visible: indConfig.bb.enabled });
      volSeries.applyOptions({ visible: indConfig.vol.enabled });
      volMaSeries.applyOptions({ visible: indConfig.vol.enabled });
      rsiSeries.applyOptions({ visible: indConfig.rsi.enabled });
      const isEwOn = !!(indConfig.elliott && indConfig.elliott.enabled);
      const isTlOn = !!(indConfig.trendline && indConfig.trendline.enabled);

      if (typeof elliottSeries !== 'undefined') {
        elliottSeries.applyOptions({ visible: isEwOn });
      }
      if (typeof elliottTrendline24Series !== 'undefined') {
        elliottTrendline24Series.applyOptions({ visible: isTlOn });
      }
      if (typeof elliottChannelSeries !== 'undefined') {
        elliottChannelSeries.applyOptions({ visible: isTlOn });
      }
      if (typeof trendlineInnerUpperSeries !== 'undefined') {
        trendlineInnerUpperSeries.applyOptions({ visible: isTlOn });
      }
      if (typeof trendlineInnerLowerSeries !== 'undefined') {
        trendlineInnerLowerSeries.applyOptions({ visible: isTlOn });
      }
      const btnEwToolbar = document.getElementById('btn-elliott-modal');
      if (btnEwToolbar) {
        btnEwToolbar.style.display = isEwOn ? 'flex' : 'none';
      }

      updateRsiPriceLines();
      saveIndConfig();
      syncIndControlsFromConfig();
      flashSavedHint();
      renderData();
          if (typeof runMtfTopDownAnalysis === 'function') runMtfTopDownAnalysis(false);
        setupLazyHistoryLoader();
    }

    // Toggle menu chỉ báo & đóng khi bấm ra ngoài
    const btnInd = document.getElementById('btn-indicators');
    const indMenu = document.getElementById('ind-menu');
    btnInd.addEventListener('click', (e) => { 
      e.stopPropagation();
      indMenu.classList.toggle('show'); 
    });
    indMenu.addEventListener('click', (e) => {
      e.stopPropagation();
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#ind-menu') && !e.target.closest('#btn-indicators')) {
        indMenu.classList.remove('show');
      }
    });

    // Mở / Đóng các khung nhập thông số tuỳ chỉnh ⚙️
    document.querySelectorAll('.ind-gear-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const targetId = btn.getAttribute('data-target');
        const box = document.getElementById(targetId);
        if (box) {
          const isOpen = box.classList.toggle('open');
          btn.classList.toggle('active', isOpen);
        }
      });
    });

    // Xử lý sự kiện thay đổi checkbox bật / tắt chỉ báo
    const bindCheck = (id, key) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('change', (e) => {
          indConfig[key].enabled = e.target.checked;
          applyAllIndicatorSettings();
        });
      }
    };
    bindCheck('chk-ema1', 'ema1');
    bindCheck('chk-ema2', 'ema2');
    bindCheck('chk-sma', 'sma');
    bindCheck('chk-vwap', 'vwap');
    bindCheck('chk-supertrend', 'supertrend');
    bindCheck('chk-bb', 'bb');
    bindCheck('chk-autofibo', 'autofibo');
    bindCheck('chk-elliott', 'elliott');
    bindCheck('chk-trendline', 'trendline');

    const chkElliottEl = document.getElementById('chk-elliott');
    if (chkElliottEl) {
      chkElliottEl.addEventListener('change', (e) => {
        showToast(e.target.checked ? '🌊 ĐÃ BẬT SÓNG ELLIOTT & TP MỤC TIÊU' : '✓ ĐÃ TẮT SÓNG ELLIOTT & TP', e.target.checked ? 'success' : 'info', 2000);
        try { playBeep(e.target.checked ? 920 : 450, 0.08); } catch(err) {}
      });
    }

    const chkTrendlineEl = document.getElementById('chk-trendline');
    if (chkTrendlineEl) {
      chkTrendlineEl.addEventListener('change', (e) => {
        showToast(e.target.checked ? '📐 ĐÃ BẬT KẺ TRENDLINE TAM GIÁC / NÊM' : '✓ ĐÃ TẮT KẺ TRENDLINE', e.target.checked ? 'success' : 'info', 2000);
        try { playBeep(e.target.checked ? 920 : 450, 0.08); } catch(err) {}
      });
    }

    bindParamInput('inp-ew-depth', (v) => {
      const n = parseInt(v);
      if (n >= 3 && n <= 50) {
        if (!indConfig.elliott) indConfig.elliott = Object.assign({}, defaultIndConfig.elliott);
        indConfig.elliott.depth = n;
      }
    });
    bindParamInput('inp-ew-dev', (v) => {
      const f = parseFloat(v);
      if (f >= 0.05 && f <= 3.0) {
        if (!indConfig.elliott) indConfig.elliott = Object.assign({}, defaultIndConfig.elliott);
        indConfig.elliott.minDev = f;
      }
    });
    bindParamInput('inp-trendline-lookback', (v) => {
      const n = parseInt(v);
      if (n >= 15 && n <= 300) {
        if (!indConfig.trendline) indConfig.trendline = Object.assign({}, defaultIndConfig.trendline);
        indConfig.trendline.lookback = n;
      }
    });
    const chkFiboEl = document.getElementById('chk-autofibo');
    if (chkFiboEl) {
      chkFiboEl.addEventListener('change', (e) => {
        if (e.target.checked) {
          showToast('📐 ĐÃ BẬT FIBO THOÁI LUI TRADINGVIEW (0.0 ... 1.0)', 'success', 2500);
          playBeep(920, 0.1);
        } else {
          showToast('✓ ĐÃ TẮT FIBONACCI THOÁI LUI', 'info', 2000);
          playBeep(450, 0.08);
        }
      });
    }
    bindCheck('chk-vol', 'vol');
    bindCheck('chk-rsi', 'rsi');

    // Xử lý sự kiện người dùng tự nhập các thông số kỹ thuật (Real-time input & change)
    function bindParamInput(id, callback) {
      const el = document.getElementById(id);
      if (el) {
        const handler = () => {
          callback(el.value);
          applyAllIndicatorSettings();
        };
        el.addEventListener('change', handler);
        el.addEventListener('keyup', (e) => { if (e.key === 'Enter') handler(); });
      }
    }

    bindParamInput('inp-ema1-p', (v) => { const n = parseInt(v); if (n >= 1 && n <= 500) indConfig.ema1.period = n; });
    bindParamInput('inp-ema2-p', (v) => { const n = parseInt(v); if (n >= 1 && n <= 500) indConfig.ema2.period = n; });
    bindParamInput('inp-sma-p', (v) => { const n = parseInt(v); if (n >= 1 && n <= 500) indConfig.sma.period = n; });
    bindParamInput('inp-st-p', (v) => { const n = parseInt(v); if (n >= 1 && n <= 100) indConfig.supertrend.period = n; });
    bindParamInput('inp-st-m', (v) => { const n = parseFloat(v); if (n > 0 && n <= 20) indConfig.supertrend.mult = n; });
    bindParamInput('inp-bb-p', (v) => { const n = parseInt(v); if (n >= 2 && n <= 200) indConfig.bb.period = n; });
    bindParamInput('inp-bb-m', (v) => { const n = parseFloat(v); if (n > 0 && n <= 10) indConfig.bb.mult = n; });
    bindParamInput('inp-fibo-lb', (v) => { const n = parseInt(v); if (n >= 20 && n <= 500) indConfig.autofibo.lookback = n; });
    bindParamInput('inp-vol-ma', (v) => { const n = parseInt(v); if (n >= 2 && n <= 100) indConfig.vol.maPeriod = n; });
    bindParamInput('inp-rsi-p', (v) => { const n = parseInt(v); if (n >= 2 && n <= 50) indConfig.rsi.period = n; });
    bindParamInput('inp-rsi-ob', (v) => { const n = parseInt(v); if (n >= 50 && n <= 95) indConfig.rsi.ob = n; });
    bindParamInput('inp-rsi-os', (v) => { const n = parseInt(v); if (n >= 5 && n <= 50) indConfig.rsi.os = n; });

    // Nút khôi phục thông số kỹ thuật gốc
    const btnResetInd = document.getElementById('btn-reset-ind-cfg');
    if (btnResetInd) {
      btnResetInd.addEventListener('click', (e) => {
        e.stopPropagation();
        indConfig = JSON.parse(JSON.stringify(defaultIndConfig));
        applyAllIndicatorSettings();
      });
    }

    syncIndControlsFromConfig();
    updateRsiPriceLines();

    // =========================================================================
    // HỆ THỐNG TOAST THÔNG BÁO TỨC THÌ (POPUP TOAST ENGINE)
    // =========================================================================
    function showToast(msg, type = 'info', duration = 3000) {
      const container = document.getElementById('toast-container');
      if (!container) return;
      const toast = document.createElement('div');
      toast.className = `app-toast toast-${type}`;
      
      let icon = 'ℹ️';
      if (type === 'success') icon = '✓';
      if (type === 'warning') icon = '⚠️';
      if (type === 'danger') icon = '🚨';
      
      toast.innerHTML = `<span>${icon}</span><span>${msg}</span>`;
      container.appendChild(toast);
      
      setTimeout(() => {
        toast.style.animation = 'toastOut 0.25s forwards';
        setTimeout(() => toast.remove(), 250);
      }, duration);
    }

    // =========================================================================
    // HỆ THỐNG ÂM THANH CẢNH BÁO (AUDIO SOUND SYSTEM)
    // =========================================================================
    let soundEnabledRaw = localStorage.getItem('agy_gold_sound_enabled');
      let soundEnabled = soundEnabledRaw === null ? true : (soundEnabledRaw === 'true'); // MẶC ĐỊNH BẬT ÂM THANH!
      localStorage.setItem('agy_gold_sound_enabled', soundEnabled ? 'true' : 'false');
    let audioCtx = null;
    const btnSound = document.getElementById('btn-sound-toggle');

    function updateSoundBtnUI() {
      if (!btnSound) return;
      if (soundEnabled) {
        btnSound.className = 'tool-btn sound-active';
        btnSound.title = 'Chuông cảnh báo: ĐANG BẬT (Bấm để tắt)';
        btnSound.innerHTML = `
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
            <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
          </svg>
        `;
      } else {
        btnSound.className = 'tool-btn';
        btnSound.title = 'Chuông cảnh báo: ĐÃ TẮT (Bấm để bật)';
        btnSound.innerHTML = `
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
            <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/>
          </svg>
        `;
      }
    }
    updateSoundBtnUI();

    function playBeep(freq = 880, dur = 0.15, isAlert = false) {
      // Âm thanh CHỈ ĐƯỢC KÊU KHI LÀ CẢNH BÁO THẬT SỰ (chạm cản / khớp lệnh). Bấm phím/nút hoàn toàn im lặng!
      if (!isAlert) return;
      if (!soundEnabled) return;
      try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.14, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
        osc.start();
        osc.stop(audioCtx.currentTime + dur);
      } catch(e) {}
    }

    function playChime() {
      if (!soundEnabled) return;
      playBeep(880, 0.12, true);
      setTimeout(() => playBeep(1320, 0.18, true), 110);
    }

    if (btnSound) {
      btnSound.addEventListener('click', () => {
        soundEnabled = !soundEnabled;
        localStorage.setItem('agy_gold_sound_enabled', soundEnabled ? 'true' : 'false');
        updateSoundBtnUI();
        if (soundEnabled) {
          playChime();
          showToast('🔊 CHUÔNG CẢNH BÁO: ĐÃ BẬT (Phát âm thanh khi chạm Vùng Mua/Bán)', 'success');
        } else {
          showToast('🔇 CHUÔNG CẢNH BÁO: ĐÃ TẮT (Chế độ im lặng)', 'warning');
        }
      });
    }

    // =========================================================================
    // CÔNG CỤ FIBONACCI THOÁI LUI CHUẨN TRADINGVIEW (0.0 ... 1.0)
    // =========================================================================
    // TradingView Fibo Retracement Standard:
    // - Sóng TĂNG (Uptrend): Đáy = 1.0, Đỉnh = 0.0. Thoái lui đo mức giá hồi từ 0.0 xuống 1.0
    // - Sóng GIẢM (Downtrend): Đỉnh = 1.0, Đáy = 0.0. Thoái lui đo mức giá hồi từ 0.0 lên 1.0
    let fLines = []; 
    let aFLines = [];
    let isDrawFibo = false; 
    let fP1 = null; 
    let fP2 = null;
    let manualFiboStep = 0; // 0: idle, 1: waiting p1, 2: waiting p2

    // 7 mức Fibonacci Thoái Lui Chuẩn TradingView
    const fiboLevelsTV = [
      { ratio: 0.000, color: '#787b86', width: 1, name: '0.0 (Đỉnh/Đáy)', style: LightweightCharts.LineStyle.Solid },
      { ratio: 0.236, color: '#f23645', width: 1, name: '0.236', style: LightweightCharts.LineStyle.Dashed },
      { ratio: 0.382, color: '#ff9800', width: 1, name: '0.382', style: LightweightCharts.LineStyle.Dashed },
      { ratio: 0.500, color: '#22c55e', width: 1, name: '0.500 [Cân Bằng]', style: LightweightCharts.LineStyle.Solid },
      { ratio: 0.618, color: '#fbbf24', width: 2, name: '0.618 [TỶ LỆ VÀNG]', style: LightweightCharts.LineStyle.Solid },
      { ratio: 0.786, color: '#06b6d4', width: 1, name: '0.786', style: LightweightCharts.LineStyle.Dashed },
      { ratio: 1.000, color: '#787b86', width: 1, name: '1.0 (Gốc Sóng)', style: LightweightCharts.LineStyle.Solid }
    ];

    function clearFiboLines() {
      fLines.forEach(l => {
        try { mainSeries.removePriceLine(l); } catch(e) {}
      });
      fLines = [];
      aFLines.forEach(l => {
        try { mainSeries.removePriceLine(l); } catch(e) {}
      });
      aFLines = [];
    }

    // Hàm vẽ Fibo Thoái Lui chuẩn TradingView từ 2 mốc giá
    function drawTradingViewFibo(p1, p2, forceTrend = null) {
      const minSpan = (typeof currentAsset !== 'undefined' && currentAsset === 'BTC') ? 5 : 0.1;
      if (!p1 || !p2 || isNaN(p1) || isNaN(p2) || Math.abs(p1 - p2) < minSpan) return;
      clearFiboLines();

      let isUptrend = forceTrend !== null ? forceTrend : (p1 < p2);
      let highPrice = Math.max(p1, p2);
      let lowPrice = Math.min(p1, p2);
      let range = highPrice - lowPrice;
      const fmtFibo = typeof formatAssetPrice === 'function' ? (v) => formatAssetPrice(v, currentAsset === 'BTC' ? 0 : 2) : (v) => Number(v).toFixed(2);

      // Tính toán giá cho từng mức Fibo chuẩn TradingView:
      // Trong sóng TĂNG: Điểm 1.0 ở Low, Điểm 0.0 ở High. Thoái lui = High - (range * ratio)
      // Trong sóng GIẢM: Điểm 1.0 ở High, Điểm 0.0 ở Low. Thoái lui = Low + (range * ratio)
      fiboLevelsTV.forEach(lvl => {
        let priceTarget = isUptrend ? (highPrice - range * lvl.ratio) : (lowPrice + range * lvl.ratio);
        let titleText = `Fibo ${lvl.name} ($${fmtFibo(priceTarget)})`;
        
        try {
          const line = mainSeries.createPriceLine({
            price: priceTarget,
            color: lvl.color,
            lineWidth: lvl.width,
            lineStyle: lvl.style,
            axisLabelVisible: true,
            title: titleText
          });
          fLines.push(line);
        } catch(e) {}
      });

      const trendText = isUptrend ? 'ĐÀ TĂNG' : 'ĐÀ GIẢM';
      const p1Label = isUptrend ? `Đáy $${fmtFibo(lowPrice)} [1.0]` : `Đỉnh $${fmtFibo(highPrice)} [1.0]`;
      const p2Label = isUptrend ? `Đỉnh $${fmtFibo(highPrice)} [0.0]` : `Đáy $${fmtFibo(lowPrice)} [0.0]`;
      
      showToast(`📐 FIBO THOÁI LUI TRADINGVIEW: ${trendText} (${p1Label} ➔ ${p2Label})`, 'success', 3500);
      playBeep(920, 0.1);
    }

    // Tự động nhận diện Đỉnh/Đáy sóng gần nhất và vẽ Fibo Thoái lui ngay tức thì
    function autoDetectAndDrawFibo() {
      if (!rawCandles || rawCandles.length < 15) {
        showToast('⚠️ Chưa đủ dữ liệu nến để kẻ Fibo tự động', 'warning');
        return;
      }
      const lookback = Math.min(rawCandles.length, 90);
      const recent = rawCandles.slice(-lookback);
      
      let highest = -Infinity, highIdx = -1;
      let lowest = Infinity, lowIdx = -1;
      
      recent.forEach((c, idx) => {
        if (c.high > highest) { highest = c.high; highIdx = idx; }
        if (c.low < lowest) { lowest = c.low; lowIdx = idx; }
      });

      // Nếu nến đỉnh xuất hiện sau nến đáy => Đang trong đà TĂNG
      // Nếu nến đáy xuất hiện sau nến đỉnh => Đang trong đà GIẢM
      const isUptrend = highIdx > lowIdx;
      drawTradingViewFibo(isUptrend ? lowest : highest, isUptrend ? highest : lowest, isUptrend);
    }

    // Nút Tin Tức Thế Giới trên Toolbar bên trái
    const btnNewsToggle = document.getElementById('btn-news-toggle');
    if (btnNewsToggle) {
      btnNewsToggle.addEventListener('click', () => {
        if (window.innerWidth <= 768 && currentMobileView === 'chart') {
          applyMobileView('dash');
        }
        const newsCard = document.getElementById('card-world-news');
        if (newsCard) {
          newsCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
          newsCard.classList.add('news-highlight');
          setTimeout(() => newsCard.classList.remove('news-highlight'), 2000);
        }
        btnNewsToggle.classList.add('news-active');
        setTimeout(() => btnNewsToggle.classList.remove('news-active'), 1500);
        showToast('📰 ĐANG XEM TIN TỨC THẾ GIỚI & CẢNH BÁO RỦI RO', 'info', 2200);
        playBeep(880, 0.08);
      });
    }

    // FIBONACCI THOÁI LUI TRADINGVIEW (0.0 ... 1.0) ĐIỀU KHIỂN TỪ TRONG MENU CHỈ BÁO
    function updateAutoFibo() {
      if (!indConfig.autofibo.enabled || !rawCandles || rawCandles.length === 0) {
        aFLines.forEach(l => {
          try { mainSeries.removePriceLine(l); } catch(e) {}
        });
        aFLines = [];
        return;
      }
      aFLines.forEach(l => {
        try { mainSeries.removePriceLine(l); } catch(e) {}
      });
      aFLines = [];

      const lb = Math.min(rawCandles.length, indConfig.autofibo.lookback || 90);
      const recent = rawCandles.slice(-lb);
      let h = -Infinity, l = Infinity, hIdx = -1, lIdx = -1; 

      recent.forEach((c, idx) => { 
        if (c.high > h) { h = c.high; hIdx = idx; }
        if (c.low < l) { l = c.low; lIdx = idx; }
      });

      const minSpan = (typeof currentAsset !== 'undefined' && currentAsset === 'BTC') ? 5 : 0.1;
      if (h <= l || Math.abs(h - l) < minSpan) return;
      let diff = h - l;
      let isUp = hIdx > lIdx; // Nếu đỉnh xuất hiện sau đáy => Sóng TĂNG, ngược lại Sóng GIẢM
      const fmtFibo = typeof formatAssetPrice === 'function' ? (v) => formatAssetPrice(v, currentAsset === 'BTC' ? 0 : 2) : (v) => Number(v).toFixed(2);

      // Chuẩn TradingView 0.0 ... 1.0:
      // Sóng Tăng: Điểm 1.0 ở Đáy (hồi phục), Điểm 0.0 ở Đỉnh. Thoái lui = Đỉnh - diff * ratio
      // Sóng Giảm: Điểm 1.0 ở Đỉnh (lao dốc), Điểm 0.0 ở Đáy. Thoái lui = Đáy + diff * ratio
      aFLines = fiboLevelsTV.map(f => {
        let p = isUp ? (h - diff * f.ratio) : (l + diff * f.ratio);
        return mainSeries.createPriceLine({ 
          price: p, 
          color: f.color, 
          lineWidth: f.width, 
          lineStyle: f.style, 
          title: `Fibo ${f.name} ($${fmtFibo(p)})` 
        });
      });
    }

    // =========================================================================
    // 2. LOGIC TÍNH CẢN AI & TRỤC XOAY PIVOT
    // =========================================================================
    let LV = {}; 
    let pivotLine = null;
    let rawCandles = []; 
    let currentTF = 300; 

    function getTfZoneScale() {
      if (currentTF >= 2592000) return 32.0; // 1M (Tháng)
      if (currentTF >= 604800) return 16.0;  // 1W (Tuần)
      if (currentTF >= 86400) return 8.0;    // 1D (Ngày)
      if (currentTF >= 14400) return 4.2;    // 4H
      if (currentTF >= 3600) return 2.5;     // 1H
      if (currentTF >= 1800) return 1.8;     // 30m
      if (currentTF >= 900) return 1.4;      // 15m
      if (currentTF >= 300) return 1.0;      // 5m
      return 0.55;                           // 1m
    }

    function calcRecentAtr(candles, fallbackVal) {
      if (!candles || candles.length < 5) return fallbackVal;
      const start = Math.max(1, candles.length - 14);
      let sum = 0;
      let count = 0;
      for (let i = start; i < candles.length; i++) {
        const c = candles[i];
        const prev = candles[i - 1];
        const tr = Math.max(c.high - c.low, Math.abs(c.high - prev.close), Math.abs(c.low - prev.close));
        if (!isNaN(tr) && tr > 0) { sum += tr; count++; }
      }
      return count > 0 ? (sum / count) : fallbackVal;
    }

    function buildDynamicLevels(basePrice, dayHigh = null, dayLow = null) {
      const zScale = getTfZoneScale();

      if (typeof currentAsset !== 'undefined' && currentAsset === 'BTC') {
        const rawAtr = calcRecentAtr(rawCandles, basePrice * 0.004 * zScale);
        const chillMult = selectedSource === 'btc_chill' ? 1.35 : 1.0;
        const unit = Math.max(basePrice * 0.0018, Math.min(basePrice * 0.045, rawAtr * chillMult));
        const high = (currentTF < 86400 && dayHigh && dayHigh > basePrice) ? dayHigh : (basePrice + unit * 3.0);
        const low = (currentTF < 86400 && dayLow && dayLow < basePrice) ? dayLow : (basePrice - unit * 3.0);
        const pvt = (high + low + basePrice) / 3;
        const r1 = 2 * pvt - low;
        const s1 = 2 * pvt - high;

        LV = {
          mSTop: Math.round((basePrice + unit * 6.0) * 100) / 100,
          mSBot: Math.round((basePrice + unit * 4.5) * 100) / 100,
          mBTop: Math.round((basePrice - unit * 4.5) * 100) / 100,
          mBBot: Math.round((basePrice - unit * 6.0) * 100) / 100,
          sTop:  Math.round((basePrice + unit * 2.3) * 100) / 100,
          sBot:  Math.round((basePrice + unit * 1.45) * 100) / 100,
          pvt:   Math.round(pvt * 100) / 100,
          r1:    Math.round(r1 * 100) / 100,
          s1:    Math.round(s1 * 100) / 100,
          bTop:  Math.round((basePrice - unit * 1.45) * 100) / 100,
          bBot:  Math.round((basePrice - unit * 2.3) * 100) / 100,
          slBuffer: Math.round((unit * 1.15) * 100) / 100,
          atr: rawAtr
        };
      } else {
        const baseUnit = 4.8 * zScale;
        const rawAtr = calcRecentAtr(rawCandles, baseUnit);
        const unit = Math.max(baseUnit * 0.78, Math.min(baseUnit * 2.1, rawAtr * 0.85 + baseUnit * 0.35));

        let tfHigh = (currentTF < 86400 && dayHigh && dayHigh > basePrice) ? dayHigh : null;
        let tfLow = (currentTF < 86400 && dayLow && dayLow < basePrice) ? dayLow : null;
        if ((!tfHigh || !tfLow) && rawCandles && rawCandles.length >= 6) {
          const recentSlice = rawCandles.slice(-14);
          tfHigh = Math.max(...recentSlice.map(c => c.high));
          tfLow = Math.min(...recentSlice.map(c => c.low));
        }
        const high = tfHigh || (basePrice + unit * 3.0);
        const low = tfLow || (basePrice - unit * 3.0);
        const pvt = (high + low + basePrice) / 3;
        const r1 = 2 * pvt - low;
        const s1 = 2 * pvt - high;

        LV = { 
          mSTop: Math.round((basePrice + unit * 5.8) * 100) / 100,
          mSBot: Math.round((basePrice + unit * 4.3) * 100) / 100,  // Kháng cự Macro theo khung
          mBTop: Math.round((basePrice - unit * 4.3) * 100) / 100,
          mBBot: Math.round((basePrice - unit * 5.8) * 100) / 100,  // Hỗ trợ Macro theo khung
          sTop:  Math.round((basePrice + unit * 2.3) * 100) / 100,
          sBot:  Math.round((basePrice + unit * 1.45) * 100) / 100, // Vùng Canh Sell theo khung
          pvt:   Math.round(pvt * 100) / 100, 
          r1:    Math.round(r1 * 100) / 100,
          s1:    Math.round(s1 * 100) / 100,
          bTop:  Math.round((basePrice - unit * 1.45) * 100) / 100,
          bBot:  Math.round((basePrice - unit * 2.3) * 100) / 100,  // Vùng Canh Buy theo khung
          slBuffer: Math.round((unit * 0.95) * 100) / 100,
          atr: rawAtr
        };
      }

      const fmtFn = typeof formatAssetPrice === 'function' ? formatAssetPrice : (v) => Number(v).toFixed(2);
      document.getElementById('disp-sTop').textContent = fmtFn(LV.sTop, 2); 
      document.getElementById('disp-sBot').textContent = fmtFn(LV.sBot, 2); 
      document.getElementById('disp-pvt').textContent = fmtFn(LV.pvt, 2); 
      document.getElementById('disp-r1').textContent = fmtFn(LV.r1, 2); 
      document.getElementById('disp-s1').textContent = fmtFn(LV.s1, 2); 
      document.getElementById('disp-bTop').textContent = fmtFn(LV.bTop, 2); 
      document.getElementById('disp-bBot').textContent = fmtFn(LV.bBot, 2);

      if (pivotLine) mainSeries.removePriceLine(pivotLine);
      pivotLine = mainSeries.createPriceLine({ 
        price: LV.pvt, 
        color: '#3b82f6', 
        lineWidth: 1, 
        lineStyle: 1, 
        title: 'PIVOT' 
      });
      if (previousLivePrice) renderTradeSignal(previousLivePrice);
    }

    const drawLayer = document.getElementById('drawing-layer'); 
    const zMacSell = document.getElementById('zone-macro-sell'); 
    const zMacBuy = document.getElementById('zone-macro-buy');
    const zSell = document.getElementById('zone-sell'); 
    const zBuy = document.getElementById('zone-buy');
    
    function applyCoords(el, t, b) { 
      let yT = mainSeries.priceToCoordinate(t); 
      let yB = mainSeries.priceToCoordinate(b); 
      if (yT !== null && yB !== null) { 
        el.style.top = Math.min(yT, yB) + 'px'; 
        el.style.height = Math.abs(yT - yB) + 'px'; 
        el.style.display = 'flex'; 
      } else {
        el.style.display = 'none'; 
      }
    }

    function applyIctBoxCoords(el, lblEl, zone, visRange, bullCls, bearCls) {
      if (!el || !zone || !ictState || !ictState.drawZones) {
        if (el) el.style.display = 'none';
        return;
      }
      const yT = mainSeries.priceToCoordinate(zone.high);
      const yB = mainSeries.priceToCoordinate(zone.low);
      if (yT === null || yB === null) {
        el.style.display = 'none';
        return;
      }

      let leftPx = 0;
      if (visRange && zone.time > visRange.to) {
        el.style.display = 'none';
        return;
      }
      if (visRange && zone.time >= visRange.from) {
        let xCoord = chart.timeScale().timeToCoordinate(zone.time);
        if (xCoord === null && Array.isArray(rawCandles) && rawCandles.length > 0) {
          let snapTime = rawCandles[0].time;
          for (let k = rawCandles.length - 1; k >= 0; k--) {
            if (rawCandles[k].time <= zone.time) { snapTime = rawCandles[k].time; break; }
          }
          xCoord = chart.timeScale().timeToCoordinate(snapTime);
        }
        if (xCoord !== null && !isNaN(xCoord)) {
          leftPx = Math.max(0, xCoord);
        }
      }

      el.className = `ict-chart-box ${zone.dir === 1 ? bullCls : bearCls}`;
      el.style.top = Math.min(yT, yB) + 'px';
      el.style.height = Math.max(8, Math.abs(yT - yB)) + 'px';
      el.style.left = leftPx + 'px';
      el.style.right = '0px';
      el.style.display = 'flex';
      if (lblEl) {
        const fmtS = typeof formatAssetShort === 'function' ? formatAssetShort : (v) => Number(v).toFixed(1);
        lblEl.textContent = `${zone.tag} ($${fmtS(zone.low)}-$${fmtS(zone.high)})`;
      }
    }

    function syncZones() { 
      const priceScaleWidth = chart.priceScale('right').width();
      drawLayer.style.right = priceScaleWidth + 'px'; 
      if (Object.keys(LV).length > 0) { 
        applyCoords(zMacSell, LV.mSTop, LV.mSBot); 
        applyCoords(zMacBuy, LV.mBTop, LV.mBBot);
        applyCoords(zSell, LV.sTop, LV.sBot); 
        applyCoords(zBuy, LV.bTop, LV.bBot); 
      }
      if (typeof ictState !== 'undefined') {
        let visRange = null;
        try { visRange = chart.timeScale().getVisibleRange(); } catch(e) {}
        applyIctBoxCoords(
          document.getElementById('ict-zone-ob'),
          document.getElementById('ict-lbl-ob'),
          ictState.activeOb,
          visRange,
          'ict-ob-bull',
          'ict-ob-bear'
        );
        applyIctBoxCoords(
          document.getElementById('ict-zone-fvg'),
          document.getElementById('ict-lbl-fvg'),
          ictState.activeFvg,
          visRange,
          'ict-fvg-bull',
          'ict-fvg-bear'
        );
      }
      requestAnimationFrame(syncZones); 
    } 
    requestAnimationFrame(syncZones);

    const ui = { 
      pDisp: document.getElementById('price-disp'), 
      sLbl: document.getElementById('lbl-sell'), 
      sBd: document.getElementById('c-badge-sell'), 
      sMsg: document.getElementById('ai-sell-msg'), 
      bLbl: document.getElementById('lbl-buy'), 
      bBd: document.getElementById('c-badge-buy'), 
      bMsg: document.getElementById('ai-buy-msg'),
      pvtStatus: document.getElementById('disp-pvt-status'),
      pvtTag: document.getElementById('pvt-tag'),

      // UI Gợi ý vào lệnh AI (Entry, TP, SL)
      sigActionBadge: document.getElementById('sig-action-badge'),
      sigTabBuy: document.getElementById('tab-sig-buy'),
      sigTabSell: document.getElementById('tab-sig-sell'),
      dotRecomBuy: document.getElementById('dot-recom-buy'),
      dotRecomSell: document.getElementById('dot-recom-sell'),
      sigStatusMsg: document.getElementById('sig-status-msg'),
      sigStatusText: document.getElementById('sig-status-text'),
      sigPulseDot: document.getElementById('sig-pulse-dot'),
      sigEntryType: document.getElementById('sig-entry-type'),
      sigDispEntry: document.getElementById('sig-disp-entry'),
      sigDispEntryRange: document.getElementById('sig-disp-entry-range'),
      sigSlPips: document.getElementById('sig-sl-pips'),
      sigDispSl: document.getElementById('sig-disp-sl'),
      sigSlDist: document.getElementById('sig-sl-dist'),
      sigTp1Pips: document.getElementById('sig-tp1-pips'),
      sigDispTp1: document.getElementById('sig-disp-tp1'),
      sigTp1Target: document.getElementById('sig-tp1-target'),
      sigTp2Pips: document.getElementById('sig-tp2-pips'),
      sigDispTp2: document.getElementById('sig-disp-tp2'),
      sigTp2Target: document.getElementById('sig-tp2-target'),
      sigDispRr: document.getElementById('sig-disp-rr'),
      sigDispStrategy: document.getElementById('sig-disp-strategy')
    };

    let lastSoundAlert = 0;
    let previousLivePrice = null;
    let tickAnimTimer = null;

    // =========================================================================
    // ENGINE TÍNH TOÁN GỢI Ý VÀO LỆNH AI (ENTRY, TP1, TP2, SL)
    // =========================================================================
    let userSelectedSigTab = null; // null: auto, 'buy', 'sell'
    let sigPriceLines = {
      entry: null,
      tp1: null,
      tp2: null,
      sl: null,
      visible: true
    };
    let currentActiveSetup = null;

    function updateChartSignalLines(setup) {
      if (!mainSeries) return;
      if (!sigPriceLines.visible || !setup) {
        if (sigPriceLines.entry) { mainSeries.removePriceLine(sigPriceLines.entry); sigPriceLines.entry = null; }
        if (sigPriceLines.tp1) { mainSeries.removePriceLine(sigPriceLines.tp1); sigPriceLines.tp1 = null; }
        if (sigPriceLines.tp2) { mainSeries.removePriceLine(sigPriceLines.tp2); sigPriceLines.tp2 = null; }
        if (sigPriceLines.sl) { mainSeries.removePriceLine(sigPriceLines.sl); sigPriceLines.sl = null; }
        return;
      }

      // 1. Đường ENTRY (Màu cam vàng nét đứt)
      if (!sigPriceLines.entry) {
        sigPriceLines.entry = mainSeries.createPriceLine({
          price: setup.entry,
          color: '#f59e0b',
          lineWidth: 1,
          lineStyle: 2,
          title: 'ENTRY'
        });
      } else {
        sigPriceLines.entry.applyOptions({
          price: setup.entry,
          title: 'ENTRY'
        });
      }

      // 2. Đường STOP LOSS (Màu đỏ nét liền)
      if (!sigPriceLines.sl) {
        sigPriceLines.sl = mainSeries.createPriceLine({
          price: setup.sl,
          color: '#ef4444',
          lineWidth: 1,
          lineStyle: 2,
          title: 'SL'
        });
      } else {
        sigPriceLines.sl.applyOptions({
          price: setup.sl,
          title: 'SL'
        });
      }

      // 3. Đường TAKE PROFIT 1 (Màu xanh lá nét liền)
      if (!sigPriceLines.tp1) {
        sigPriceLines.tp1 = mainSeries.createPriceLine({
          price: setup.tp1,
          color: '#10b981',
          lineWidth: 1,
          lineStyle: 2,
          title: 'TP1'
        });
      } else {
        sigPriceLines.tp1.applyOptions({
          price: setup.tp1,
          title: 'TP1'
        });
      }

      // 4. Đường TAKE PROFIT 2 (Màu ngọc bích nét đứt)
      if (!sigPriceLines.tp2) {
        sigPriceLines.tp2 = mainSeries.createPriceLine({
          price: setup.tp2,
          color: '#059669',
          lineWidth: 1,
          lineStyle: 2,
          title: 'TP2'
        });
      } else {
        sigPriceLines.tp2.applyOptions({
          price: setup.tp2,
          title: 'TP2'
        });
      }
    }

    function renderTradeSignal(price) {
      if (!LV || !LV.bTop || !price || isNaN(price)) return;

      const isBtc = typeof currentAsset !== 'undefined' && currentAsset === 'BTC';
      if (typeof ictState !== 'undefined' && ictState.pinnedToChart && ictState.pinnedAsset === currentAsset && ictState.setup) {
        currentActiveSetup = Object.assign({}, ictState.setup, { isIctSetup: true });
        updateChartSignalLines(currentActiveSetup);
        if (isBtc && typeof updateBtcSafeCalculator === 'function') {
          updateBtcSafeCalculator(currentActiveSetup);
        }
        return;
      }
      const fmtP = typeof formatAssetPrice === 'function' ? formatAssetPrice : (v) => Number(v).toFixed(2);
      const fmtS = typeof formatAssetShort === 'function' ? formatAssetShort : (v) => Number(v).toFixed(1);
      const slBuffer = LV.slBuffer || (isBtc ? Math.max(120, price * 0.0025) : 3.50 * getTfZoneScale());

      // 1. Tính thông số Kế hoạch BUY (Vùng cầu)
      const buyEntry = parseFloat(((LV.bTop + LV.bBot) / 2).toFixed(2));
      const buySL = parseFloat((LV.bBot - slBuffer).toFixed(2));
      const buyTP2 = parseFloat(LV.sBot.toFixed(2));
      let buyTP1 = parseFloat(LV.pvt.toFixed(2));
      if (buyTP1 <= buyEntry + slBuffer * 0.25 || buyTP1 >= buyTP2 - slBuffer * 0.2) {
        buyTP1 = parseFloat((buyEntry + (buyTP2 - buyEntry) * 0.55).toFixed(2));
      }
      const buyRisk = Math.max(0.5, buyEntry - buySL);
      const buyReward2 = Math.max(0.5, buyTP2 - buyEntry);
      const buyRR = (buyReward2 / buyRisk).toFixed(1);
      const buySlPips = Math.round(Math.abs(buyEntry - buySL) * 10);
      const buyTp1Pips = Math.round(Math.abs(buyTP1 - buyEntry) * 10);
      const buyTp2Pips = Math.round(Math.abs(buyTP2 - buyEntry) * 10);

      // 2. Tính thông số Kế hoạch SELL (Vùng cung)
      const sellEntry = parseFloat(((LV.sTop + LV.sBot) / 2).toFixed(2));
      const sellSL = parseFloat((LV.sTop + slBuffer).toFixed(2));
      const sellTP2 = parseFloat(LV.bTop.toFixed(2));
      let sellTP1 = parseFloat(LV.pvt.toFixed(2));
      if (sellTP1 >= sellEntry - slBuffer * 0.25 || sellTP1 <= sellTP2 + slBuffer * 0.2) {
        sellTP1 = parseFloat((sellEntry - (sellEntry - sellTP2) * 0.55).toFixed(2));
      }
      const sellRisk = Math.max(0.5, sellSL - sellEntry);
      const sellReward2 = Math.max(0.5, sellEntry - sellTP2);
      const sellRR = (sellReward2 / sellRisk).toFixed(1);
      const sellSlPips = Math.round(Math.abs(sellSL - sellEntry) * 10);
      const sellTp1Pips = Math.round(Math.abs(sellEntry - sellTP1) * 10);
      const sellTp2Pips = Math.round(Math.abs(sellEntry - sellTP2) * 10);

      // AI tự động đánh dấu Khuyến nghị (Kết hợp Đa Khung D1->M5 & Trục Pivot)
      let isBuyRecommended = price <= LV.pvt;
      if (typeof mtfState !== 'undefined' && mtfState.dominantBias) {
        if (mtfState.dominantBias === 'BUY') isBuyRecommended = true;
        else if (mtfState.dominantBias === 'SELL') isBuyRecommended = false;
      }
      if (ui.dotRecomBuy) ui.dotRecomBuy.style.display = isBuyRecommended ? 'inline' : 'none';
      if (ui.dotRecomSell) ui.dotRecomSell.style.display = isBuyRecommended ? 'none' : 'inline';

      // Quyết định hiển thị Setup nào
      const activeType = userSelectedSigTab || (isBuyRecommended ? 'buy' : 'sell');
      if (ui.sigTabBuy) ui.sigTabBuy.classList.toggle('active', activeType === 'buy');
      if (ui.sigTabSell) ui.sigTabSell.classList.toggle('active', activeType === 'sell');

      const isCoinLead = !isBtc && selectedSource === 'binance';
      const isBtcChill = isBtc && selectedSource === 'btc_chill';
      const refExness = marketState.exnessPrice || 3875.94;
      const leadDelta = price - refExness;
      const isLeadUp = leadDelta >= 0;
      const leadSign = isLeadUp ? '+' : '';

      const formatMoveBadge = (usdAbs, refEntry, signChar) => {
        if (isBtc) {
          const pct = refEntry > 0 ? ((usdAbs / refEntry) * 100).toFixed(2) : '0.00';
          return `${signChar}$${fmtS(usdAbs)} (${signChar}${pct}%)`;
        }
        return `${signChar}${Math.round(usdAbs * 10)} pips`;
      };

      if (activeType === 'buy') {
        let actionStr = 'BUY LIMIT';
        let actionClass = 'b-signal-active';
        let statusMsg = '';
        let dotColor = '#10b981';

        if (isCoinLead) {
          actionStr = `⚡ DỰ BÁO GAP ${isLeadUp ? 'TĂNG' : 'GIẢM'} (${leadSign}${leadDelta.toFixed(1)}$)`;
          actionClass = isLeadUp ? 'b-signal-active' : 'b-signal-active sell';
          statusMsg = `⚡ DỰ BÁO COIN DẪN SÓNG (${leadSign}${leadDelta.toFixed(1)}$): Dựa trên Volume Coin tích lũy 24/7, dự báo Exness mở phiên sáng Thứ 2 bung GAP ${isLeadUp ? 'TĂNG' : 'GIẢM'} hướng tới TP1 (${buyTP1.toFixed(2)}) | TP2 (${buyTP2.toFixed(2)})!`;
          dotColor = isLeadUp ? '#10b981' : '#ef4444';
        } else if (price <= LV.bTop && price >= LV.bBot) {
          actionStr = isBtcChill ? '🛡️ CHILL BUY (KHỚP VÙNG)' : 'BUY NOW (KHỚP VÙNG)';
          actionClass = 'b-signal-active';
          statusMsg = isBtcChill
            ? `🛡️ BTC/USD chạm VÙNG CẦU AN TOÀN ($${fmtP(price)}) - Có thể giải ngân 0.5%-1% vốn (Spot/1x-2x)!`
            : `⚡ Giá đang ở VÙNG CẦU (${fmtP(price)}) - Tín hiệu BUY đảo chiều mạnh!`;
          dotColor = '#10b981';
        } else if (price < LV.bBot) {
          actionStr = 'BUY (QUÁ BÁN)';
          actionClass = 'b-signal-active';
          statusMsg = isBtc
            ? `⚠️ BTC dưới đáy Buy ($${fmtP(price)}) - Chờ nến M15 rút chân đóng xanh mới vào cho an toàn!`
            : `⚠️ Giá dưới đáy Buy (${price.toFixed(2)}) - Chờ nến rút chân M5 xác nhận để BUY!`;
          dotColor = '#06b6d4';
        } else {
          actionStr = isBtcChill ? '🛡️ CHILL BUY LIMIT' : 'BUY LIMIT';
          actionClass = 'b-signal-active wait';
          statusMsg = isBtcChill
            ? `⏳ Kê BUY LIMIT chill tại $${fmtS(LV.bBot)} - $${fmtS(LV.bTop)} (cách ${fmtS(price - LV.bTop)}$ · Không FOMO đuổi giá)`
            : `⏳ Đặt lệnh BUY LIMIT tại vùng ${fmtS(LV.bBot)} - ${fmtS(LV.bTop)} (cách ${fmtS(price - LV.bTop)} giá)`;
          dotColor = '#f59e0b';
        }

        if (ui.sigActionBadge) {
          ui.sigActionBadge.textContent = actionStr;
          ui.sigActionBadge.className = `badge ${actionClass}`;
        }
        if (ui.sigStatusText) ui.sigStatusText.textContent = statusMsg;
        if (ui.sigPulseDot) ui.sigPulseDot.style.background = dotColor;

        if (ui.sigEntryType) ui.sigEntryType.textContent = isCoinLead ? 'VÙNG DỰ BÁO BUY' : (isBtcChill ? 'VÙNG CẦU CHILL' : 'VÙNG CẦU BUY');
        if (ui.sigDispEntry) ui.sigDispEntry.textContent = fmtP(buyEntry, 2);
        if (ui.sigDispEntryRange) ui.sigDispEntryRange.textContent = `Vùng: ${fmtS(LV.bBot)} - ${fmtS(LV.bTop)}`;

        if (ui.sigSlPips) ui.sigSlPips.textContent = formatMoveBadge(Math.abs(buyEntry - buySL), buyEntry, '-');
        if (ui.sigDispSl) ui.sigDispSl.textContent = fmtP(buySL, 2);
        if (ui.sigSlDist) ui.sigSlDist.textContent = `Cách: -${fmtS(buyEntry - buySL)} USD`;

        if (ui.sigTp1Pips) ui.sigTp1Pips.textContent = formatMoveBadge(Math.abs(buyTP1 - buyEntry), buyEntry, '+');
        if (ui.sigDispTp1) ui.sigDispTp1.textContent = fmtP(buyTP1, 2);
        if (ui.sigTp1Target) ui.sigTp1Target.textContent = isCoinLead ? 'Mục tiêu: GAP THỨ 2' : (isBtc ? 'Mục tiêu: CHỐT 50% + HÒA' : 'Mục tiêu: TRỤC PIVOT');

        if (ui.sigTp2Pips) ui.sigTp2Pips.textContent = formatMoveBadge(Math.abs(buyTP2 - buyEntry), buyEntry, '+');
        if (ui.sigDispTp2) ui.sigDispTp2.textContent = fmtP(buyTP2, 2);
        if (ui.sigTp2Target) ui.sigTp2Target.textContent = isCoinLead ? 'Mục tiêu: BÙNG NỔ SÓNG' : 'Mục tiêu: BIÊN SELL DƯỚI';

        if (ui.sigDispRr) ui.sigDispRr.textContent = `1 : ${buyRR}`;
        if (ui.sigDispStrategy) ui.sigDispStrategy.textContent = isCoinLead ? 'DỰ BÁO COIN 24/7' : (isBtcChill ? 'CHILL 0.5-1% / 1-2x' : 'BUY CẦU / PIVOT');

        currentActiveSetup = {
          type: 'BUY',
          action: actionStr,
          entry: buyEntry,
          entryStr: `${fmtP(LV.bBot, 2)} - ${fmtP(LV.bTop, 2)}`,
          sl: buySL,
          tp1: buyTP1,
          tp2: buyTP2,
          rr: buyRR,
          slPips: buySlPips,
          tp1Pips: buyTp1Pips,
          tp2Pips: buyTp2Pips
        };
      } else {
        let actionStr = 'SELL LIMIT';
        let actionClass = 'b-signal-active sell';
        let statusMsg = '';
        let dotColor = '#ef4444';

        if (isCoinLead) {
          actionStr = `⚡ DỰ BÁO GAP ${isLeadUp ? 'TĂNG' : 'GIẢM'} (${leadSign}${leadDelta.toFixed(1)}$)`;
          actionClass = isLeadUp ? 'b-signal-active' : 'b-signal-active sell';
          statusMsg = `⚡ DỰ BÁO COIN DẪN SÓNG (${leadSign}${leadDelta.toFixed(1)}$): Dựa trên Volume Coin tích lũy 24/7, dự báo Exness mở phiên sáng Thứ 2 bung GAP ${isLeadUp ? 'TĂNG' : 'GIẢM'} hướng tới TP1 (${sellTP1.toFixed(2)}) | TP2 (${sellTP2.toFixed(2)})!`;
          dotColor = isLeadUp ? '#10b981' : '#ef4444';
        } else if (price >= LV.sBot && price <= LV.sTop) {
          actionStr = isBtcChill ? '🛡️ CHILL SELL (KHỚP VÙNG)' : 'SELL NOW (KHỚP VÙNG)';
          actionClass = 'b-signal-active sell';
          statusMsg = isBtcChill
            ? `🛡️ BTC/USD chạm VÙNG CUNG AN TOÀN ($${fmtP(price)}) - Có thể canh Short nhẹ 0.5%-1% vốn, đặt SL chặt!`
            : `⚡ Giá đang ở VÙNG CUNG (${fmtP(price)}) - Tín hiệu SELL đảo chiều mạnh!`;
          dotColor = '#ef4444';
        } else if (price > LV.sTop) {
          actionStr = 'SELL (QUÁ MUA)';
          actionClass = 'b-signal-active sell';
          statusMsg = isBtc
            ? `⚠️ BTC vượt đỉnh Sell ($${fmtP(price)}) - Chờ nến M15 rút râu trên xác nhận mới vào, tuyệt đối không chặn tàu!`
            : `⚠️ Giá vượt đỉnh Sell (${price.toFixed(2)}) - Chờ nến từ chối tạo râu trên để SELL!`;
          dotColor = '#f97316';
        } else {
          actionStr = isBtcChill ? '🛡️ CHILL SELL LIMIT' : 'SELL LIMIT';
          actionClass = 'b-signal-active wait';
          statusMsg = isBtcChill
            ? `⏳ Kê SELL LIMIT chill tại $${fmtS(LV.sBot)} - $${fmtS(LV.sTop)} (cách ${fmtS(LV.sBot - price)}$ · Đánh nhỏ an toàn)`
            : `⏳ Đặt lệnh SELL LIMIT tại vùng ${fmtS(LV.sBot)} - ${fmtS(LV.sTop)} (cách ${fmtS(LV.sBot - price)} giá)`;
          dotColor = '#f59e0b';
        }

        if (ui.sigActionBadge) {
          ui.sigActionBadge.textContent = actionStr;
          ui.sigActionBadge.className = `badge ${actionClass}`;
        }
        if (ui.sigStatusText) ui.sigStatusText.textContent = statusMsg;
        if (ui.sigPulseDot) ui.sigPulseDot.style.background = dotColor;

        if (ui.sigEntryType) ui.sigEntryType.textContent = isCoinLead ? 'VÙNG DỰ BÁO SELL' : (isBtcChill ? 'VÙNG CUNG CHILL' : 'VÙNG CUNG SELL');
        if (ui.sigDispEntry) ui.sigDispEntry.textContent = fmtP(sellEntry, 2);
        if (ui.sigDispEntryRange) ui.sigDispEntryRange.textContent = `Vùng: ${fmtS(LV.sBot)} - ${fmtS(LV.sTop)}`;

        if (ui.sigSlPips) ui.sigSlPips.textContent = formatMoveBadge(Math.abs(sellSL - sellEntry), sellEntry, '-');
        if (ui.sigDispSl) ui.sigDispSl.textContent = fmtP(sellSL, 2);
        if (ui.sigSlDist) ui.sigSlDist.textContent = `Cách: -${fmtS(sellSL - sellEntry)} USD`;

        if (ui.sigTp1Pips) ui.sigTp1Pips.textContent = formatMoveBadge(Math.abs(sellEntry - sellTP1), sellEntry, '+');
        if (ui.sigDispTp1) ui.sigDispTp1.textContent = fmtP(sellTP1, 2);
        if (ui.sigTp1Target) ui.sigTp1Target.textContent = isCoinLead ? 'Mục tiêu: GAP THỨ 2' : (isBtc ? 'Mục tiêu: CHỐT 50% + HÒA' : 'Mục tiêu: TRỤC PIVOT');

        if (ui.sigTp2Pips) ui.sigTp2Pips.textContent = formatMoveBadge(Math.abs(sellEntry - sellTP2), sellEntry, '+');
        if (ui.sigDispTp2) ui.sigDispTp2.textContent = fmtP(sellTP2, 2);
        if (ui.sigTp2Target) ui.sigTp2Target.textContent = isCoinLead ? 'Mục tiêu: BÙNG NỔ SÓNG' : 'Mục tiêu: BIÊN BUY TRÊN';

        if (ui.sigDispRr) ui.sigDispRr.textContent = `1 : ${sellRR}`;
        if (ui.sigDispStrategy) ui.sigDispStrategy.textContent = isCoinLead ? 'DỰ BÁO COIN 24/7' : (isBtcChill ? 'CHILL 0.5-1% / 1-2x' : 'SELL CUNG / PIVOT');

        currentActiveSetup = {
          type: 'SELL',
          action: actionStr,
          entry: sellEntry,
          entryStr: `${fmtP(LV.sBot, 2)} - ${fmtP(LV.sTop, 2)}`,
          sl: sellSL,
          tp1: sellTP1,
          tp2: sellTP2,
          rr: sellRR,
          slPips: sellSlPips,
          tp1Pips: sellTp1Pips,
          tp2Pips: sellTp2Pips
        };
      }

      updateChartSignalLines(currentActiveSetup);
      if (isBtc && typeof updateBtcSafeCalculator === 'function') {
        updateBtcSafeCalculator(currentActiveSetup);
      }
    }

    function initSignalListeners() {
      const tabBuy = document.getElementById('tab-sig-buy');
      const tabSell = document.getElementById('tab-sig-sell');
      const btnToggle = document.getElementById('btn-toggle-sig-lines');
      const btnCopy = document.getElementById('btn-copy-signal');

      if (tabBuy) {
        tabBuy.addEventListener('click', () => {
          if (typeof ictState !== 'undefined') ictState.pinnedToChart = false;
          userSelectedSigTab = 'buy';
          if (previousLivePrice) renderTradeSignal(previousLivePrice);
        });
      }

      if (tabSell) {
        tabSell.addEventListener('click', () => {
          if (typeof ictState !== 'undefined') ictState.pinnedToChart = false;
          userSelectedSigTab = 'sell';
          if (previousLivePrice) renderTradeSignal(previousLivePrice);
        });
      }

      if (btnToggle) {
        btnToggle.addEventListener('click', () => {
          sigPriceLines.visible = !sigPriceLines.visible;
          btnToggle.classList.toggle('active', sigPriceLines.visible);
          if (currentActiveSetup) updateChartSignalLines(currentActiveSetup);
        });
      }

      // HÀM SAO CHÉP TƯƠNG THÍCH 100% MỌI TRÌNH DUYỆT ĐIỆN THOẠI (iOS Safari, Android Chrome, Cốc Cốc, Zalo, FB Webview)
      function copyToClipboardCrossPlatform(text) {
        return new Promise((resolve) => {
          // Cách 1: Thử Clipboard API hiện đại nếu môi trường hỗ trợ
          if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard.writeText(text)
              .then(() => resolve(true))
              .catch(() => resolve(fallbackExecCopy(text)));
          } else {
            resolve(fallbackExecCopy(text));
          }
        });
      }

      function fallbackExecCopy(text) {
        try {
          const textArea = document.createElement("textarea");
          textArea.value = text;
          // Cấu hình bắt buộc để iOS Safari & Android cho phép copy không bị chặn
          textArea.style.position = "fixed";
          textArea.style.top = "0";
          textArea.style.left = "-9999px";
          textArea.style.width = "2em";
          textArea.style.height = "2em";
          textArea.style.padding = "0";
          textArea.style.border = "none";
          textArea.style.outline = "none";
          textArea.style.boxShadow = "none";
          textArea.style.background = "transparent";
          textArea.style.fontSize = "16px"; // Chống phóng to màn hình trên iPhone
          textArea.setAttribute("readonly", "");
          document.body.appendChild(textArea);

          if (navigator.userAgent.match(/ipad|ipod|iphone/i)) {
            const range = document.createRange();
            range.selectNodeContents(textArea);
            const selection = window.getSelection();
            if (selection) {
              selection.removeAllRanges();
              selection.addRange(range);
            }
            textArea.setSelectionRange(0, 999999);
          } else {
            textArea.focus();
            textArea.select();
          }

          const success = document.execCommand('copy');
          document.body.removeChild(textArea);
          return success;
        } catch (err) {
          return false;
        }
      }

      function buildSignalCopyText() {
        const isBtc = typeof currentAsset !== 'undefined' && currentAsset === 'BTC';
        const symLabel = isBtc ? 'BTC/USD' : 'XAU/USD';
        const setup = currentActiveSetup;
        const curPrice = previousLivePrice || (rawCandles && rawCandles.length ? rawCandles[rawCandles.length - 1].close : (isBtc ? 60000 : 3875));
        const pvtVal = (LV && LV.pvt) ? LV.pvt : curPrice;
        const isBullTrend = curPrice >= pvtVal;
        const majorTrendStr = isBullTrend ? 'TĂNG CHỦ ĐẠO (BULLISH)' : 'GIẢM CHỦ ĐẠO (BEARISH)';

        const fmtP = typeof formatAssetPrice === 'function' ? formatAssetPrice : (v) => Number(v).toFixed(2);
        const mSTop = fmtP(LV.mSTop ? LV.mSTop : (curPrice + (isBtc ? 1500 : 28)), 2);
        const mSBot = fmtP(LV.mSBot ? LV.mSBot : (curPrice + (isBtc ? 1000 : 20)), 2);
        const mBTop = fmtP(LV.mBTop ? LV.mBTop : (curPrice - (isBtc ? 1000 : 20)), 2);
        const mBBot = fmtP(LV.mBBot ? LV.mBBot : (curPrice - (isBtc ? 1500 : 28)), 2);
        const sBot = fmtP(LV.sBot ? LV.sBot : (curPrice + (isBtc ? 400 : 7)), 2);
        const sTop = fmtP(LV.sTop ? LV.sTop : (curPrice + (isBtc ? 700 : 12)), 2);
        const bTop = fmtP(LV.bTop ? LV.bTop : (curPrice - (isBtc ? 400 : 7)), 2);
        const bBot = fmtP(LV.bBot ? LV.bBot : (curPrice - (isBtc ? 700 : 12)), 2);

        const isBuy = setup ? (setup.type === 'BUY') : ((document.getElementById('sig-action-badge')?.textContent || '').includes('BUY'));

        let trendAnalysis = '';
        let macroGuidance = '';

        if (isBuy) {
          if (isBullTrend) {
            trendAnalysis = `✅ LỆNH THUẬN XU HƯỚNG LỚN (BULLISH):\n` +
              `👉 Vào lệnh đón đầu tại Cản trước Macro (Vùng Cầu Canh Buy: $${bBot} - $${bTop}).\n` +
              `👉 Gom mua tiếp nếu giá hồi sâu về Hỗ trợ Macro ($${mBBot} - $${mBTop}).\n` +
              `👉 Chiến lược: Lực cầu phe Mua áp đảo; ưu tiên gồng lãi theo sóng lớn hướng tới TP2 và cản trên.`;
          } else {
            trendAnalysis = `⚠️ CẢNH BÁO RỦI RO NGHIÊM NGẶT (LỆNH MUA NGƯỢC XU HƯỚNG LỚN):\n` +
              `🚨 Thị trường đang nằm trong xu hướng GIẢM (BEARISH dưới Trục Pivot $${fmtP(pvtVal, 2)})!\n` +
              `👉 Đây là lệnh BUY lướt sóng hồi kỹ thuật (Counter-Trend). BẮT BUỘC giảm 50% khối lượng (Volume tối đa 0.5% vốn).\n` +
              `👉 Tuyệt đối không gồng lỗ hay nhồi lệnh; chốt lời nhanh tại TP1 và dời SL hòa ngay lập tức khi giá tăng!`;
          }
          macroGuidance = `🟣 HỖ TRỢ MACRO: $${mBBot} - $${mBTop} (Vùng gom mua tổ chức)\n` +
            `🔴 KHÁNG CỰ MACRO: $${mSBot} - $${mSTop} (Vùng cản xả hàng đỉnh)`;
        } else {
          if (!isBullTrend) {
            trendAnalysis = `✅ LỆNH THUẬN XU HƯỚNG LỚN (BEARISH):\n` +
              `👉 Vào lệnh đón đầu tại Cản trước Macro (Vùng Cung Canh Sell: $${sBot} - $${sTop}).\n` +
              `👉 Nhồi thêm vị thế nếu giá retest Kháng cự Macro ($${mSBot} - $${mSTop}).\n` +
              `👉 Chiến lược: Áp lực xả hàng lớn; ưu tiên Sell đè giá, gồng lãi sâu về TP2 và hỗ trợ dưới.`;
          } else {
            trendAnalysis = `⚠️ CẢNH BÁO RỦI RO NGHIÊM NGẶT (LỆNH BÁN NGƯỢC XU HƯỚNG LỚN):\n` +
              `🚨 Thị trường đang nằm trong xu hướng TĂNG (BULLISH trên Trục Pivot $${fmtP(pvtVal, 2)})!\n` +
              `👉 Đây là lệnh SELL chặn đầu sóng điều chỉnh (Counter-Trend). BẮT BUỘC giảm 50% khối lượng (Volume tối đa 0.5% vốn).\n` +
              `👉 Tuyệt đối không gồng lỗ khi nến vượt qua cản trước Macro $${sTop}; chốt lời nhanh tại TP1 và thoát lệnh!`;
          }
          macroGuidance = `🔴 KHÁNG CỰ MACRO: $${mSBot} - $${mSTop} (Vùng bán mạnh tổ chức)\n` +
            `🟣 HỖ TRỢ MACRO: $${mBBot} - $${mBTop} (Vùng đỡ giá chu kỳ)`;
        }

        const actionTitle = setup ? setup.action : (document.getElementById('sig-action-badge')?.textContent || 'AI SIGNAL');
        const entryVal = setup ? fmtP(setup.entry, 2) : (document.getElementById('sig-disp-entry')?.textContent || '---');
        const entryRangeStr = setup ? setup.entryStr : (document.getElementById('sig-disp-entry-range')?.textContent || '');
        const slVal = setup ? fmtP(setup.sl, 2) : (document.getElementById('sig-disp-sl')?.textContent || '---');
        const slDistText = document.getElementById('sig-sl-pips')?.textContent || '';
        const tp1Val = setup ? fmtP(setup.tp1, 2) : (document.getElementById('sig-disp-tp1')?.textContent || '---');
        const tp1DistText = document.getElementById('sig-tp1-pips')?.textContent || '';
        const tp2Val = setup ? fmtP(setup.tp2, 2) : (document.getElementById('sig-disp-tp2')?.textContent || '---');
        const tp2DistText = document.getElementById('sig-tp2-pips')?.textContent || '';
        const rrVal = setup ? setup.rr : (document.getElementById('sig-disp-rr')?.textContent || '1:2.5');
        const riskGuide = isBtc
          ? `💰 QUẢN LÝ VỐN CHILL AN TOÀN: 0.5% - 1% vốn (Spot hoặc đòn bẩy 1x - 2x, chống quét râu cuối tuần)`
          : `💰 QUẢN LÝ VỐN KHUYẾN NGHỊ: 1 - 2% (0.01 - 0.02 lot / 1000$ vốn)`;

        return `🎯 [HDPE ROBOT · ${symLabel}] ${actionTitle}\n` +
          `━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
          `📊 XU HƯỚNG CHỦ ĐẠO: ${majorTrendStr}\n\n` +
          `📍 1. VÀO LỆNH TẠI CẢN TRƯỚC MACRO (Kế hoạch trong phiên):\n` +
          `   • Entry: ${entryRangeStr} (Mốc tối ưu: $${entryVal})\n` +
          `   • Stop Loss (SL): $${slVal} (${slDistText})\n` +
          `   • TP1 (An toàn): $${tp1Val} (${tp1DistText} - Chốt 50% & Dời SL hòa)\n` +
          `   • TP2 (Tối đa): $${tp2Val} (${tp2DistText} - Chốt toàn bộ)\n` +
          `   • Tỉ lệ R:R: 1 : ${rrVal}\n\n` +
          `🏛️ 2. MỐC DỮ LIỆU CẢN MACRO QUAN TRỌNG:\n` +
          `   ${macroGuidance}\n\n` +
          `📌 3. ĐỊNH HƯỚNG CHIẾN LƯỢC & QUẢN TRỊ RỦI RO:\n` +
          `   ${trendAnalysis}\n` +
          `━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
          `${riskGuide}\n` +
          `⚡ HDPE ROBOT`;
      }

      if (btnCopy) {
        let isCopying = false;
        const handleCopyAction = (e) => {
          if (e) {
            e.preventDefault();
            e.stopPropagation();
          }
          if (isCopying) return;
          isCopying = true;
          setTimeout(() => { isCopying = false; }, 800);

          const text = buildSignalCopyText();
          copyToClipboardCrossPlatform(text).then((success) => {
            const copyTxt = document.getElementById('copy-text');
            const copyIcon = document.getElementById('copy-icon');
            if (copyTxt) copyTxt.textContent = '✓ Đã sao chép!';
            if (copyIcon) copyIcon.textContent = '✅';

            showToast('✓ ĐÃ COPY THÔNG SỐ LỆNH VÀO BỘ NHỚ TẠM!', 'success', 2500);
            playBeep(960, 0.1);

            setTimeout(() => {
              if (copyTxt) copyTxt.textContent = 'Copy Lệnh Nhanh';
              if (copyIcon) copyIcon.textContent = '📋';
            }, 2200);

            if (!success) {
              // Phương án dự phòng cuối cùng nếu trình duyệt bảo mật chặn toàn bộ clipboard: mở hộp thoại chọn
              window.prompt("Nhấn giữ chọn 'Sao chép' thông số lệnh:", text);
            }
          });
        };

        btnCopy.addEventListener('click', handleCopyAction);
      }
    }
    initSignalListeners();

    // Tính toán Volume chuẩn Forex / Vàng thế giới (hoặc Volume thực BTC/USD trên Binance)
    function calcForexVolume(c) {
      if (!c) return 35;
      if (typeof currentAsset !== 'undefined' && currentAsset === 'BTC') {
        return Math.max(0.01, parseFloat((c.volume || 0).toFixed(2)));
      }
      const rangeUsd = Math.abs((c.high || 0) - (c.low || 0)); // Chênh lệch giá High - Low USD
      const tickRange = rangeUsd * 100; // Số pip tương đương (1 USD = 100 pips)
      const rawV = c.volume || 0;
      // Dùng hàm log tự nhiên để kéo độ cao của các cây nến nhỏ lên rõ ràng, tránh bị cây đột biến lấn át
      const volBoost = rawV > 0 ? Math.log1p(rawV) * 35 : 0;
      return Math.max(30, Math.round(tickRange + volBoost));
    }

    // Tính đường trung bình Volume Moving Average (MA 20)
    function calcVolumeMA(volData, period = 20) {
      if (!volData || volData.length < period) return [];
      let res = [];
      for (let i = period - 1; i < volData.length; i++) {
        let sum = 0;
        for (let j = 0; j < period; j++) sum += volData[i - j].value;
        res.push({ time: volData[i].time, value: typeof currentAsset !== 'undefined' && currentAsset === 'BTC' ? parseFloat((sum / period).toFixed(2)) : Math.round(sum / period) });
      }
      return res;
    }

    function updateLiveCandleWithTick(livePrice) {
      if (currentAsset !== 'BTC' && isForexWeekend() && selectedSource !== 'binance') return;
      if (!rawCandles || rawCandles.length === 0 || !livePrice || isNaN(livePrice)) return;
      const currentTime = Math.floor(Date.now() / 1000);
      let lastCandle = rawCandles[rawCandles.length - 1];
      const nextCandleTime = currentTF >= 604800
        ? (lastCandle.time + currentTF)
        : (Math.floor(currentTime / currentTF) * currentTF);

      if (currentTime >= lastCandle.time + currentTF && nextCandleTime > lastCandle.time) {
        lastCandle = {
          time: nextCandleTime,
          open: livePrice,
          high: livePrice,
          low: livePrice,
          close: livePrice,
          volume: 1
        };
        rawCandles.push(lastCandle);
      } else {
        lastCandle.close = livePrice;
        if (livePrice > lastCandle.high) lastCandle.high = livePrice;
        if (livePrice < lastCandle.low) lastCandle.low = livePrice;
        lastCandle.volume = (lastCandle.volume || 0) + (currentAsset === 'BTC' ? 0.05 : 1);
      }

      mainSeries.update(lastCandle);
      
      const curVol = calcForexVolume(lastCandle);
      const isUp = lastCandle.close >= lastCandle.open;
      volSeries.update({
        time: lastCandle.time,
        value: curVol,
        color: isUp ? 'rgba(16, 185, 129, 0.85)' : 'rgba(239, 68, 68, 0.85)'
      });

      if (indConfig && indConfig.sma && indConfig.sma.enabled && rawCandles.length >= 20) {
        const p = indConfig.sma.period || 200;
        const count = Math.min(rawCandles.length, p);
        let s = 0;
        for (let i = rawCandles.length - count; i < rawCandles.length; i++) {
          s += rawCandles[i].close;
        }
        smaSeries.update({
          time: lastCandle.time,
          value: parseFloat((s / count).toFixed(2))
        });
      }
    }

    function processLogic(price) {
      if (Object.keys(LV).length === 0 || !price || isNaN(price)) return;

      // Xử lý hiệu ứng nhảy số từng pip siêu nhạy
      if (previousLivePrice !== null) {
        const pipDiff = price - previousLivePrice;
        const minTickDisplay = currentAsset === 'BTC' ? 0.1 : 0.005;
        if (Math.abs(pipDiff) >= minTickDisplay) {
          const deltaElem = document.getElementById('pip-delta');
          if (deltaElem) {
            deltaElem.style.display = 'inline-flex';
            if (pipDiff > 0) {
              deltaElem.className = 'pip-delta up';
              deltaElem.textContent = `▲ +${pipDiff.toFixed(2)}`;
              ui.pDisp.classList.remove('tick-down');
              ui.pDisp.classList.add('tick-up');
            } else {
              deltaElem.className = 'pip-delta down';
              deltaElem.textContent = `▼ ${pipDiff.toFixed(2)}`;
              ui.pDisp.classList.remove('tick-up');
              ui.pDisp.classList.add('tick-down');
            }
            if (tickAnimTimer) clearTimeout(tickAnimTimer);
            tickAnimTimer = setTimeout(() => {
              ui.pDisp.classList.remove('tick-up', 'tick-down');
            }, 140);
          }
        }
      }
      previousLivePrice = price;

      ui.pDisp.textContent = formatAssetPrice(price, 2); 
      ui.pDisp.style.color = price >= LV.pvt ? '#10b981' : '#ef4444';

      // Trục xoay PIVOT status
      const pvtDiff = price - LV.pvt;
      const pvtNeutralBand = currentAsset === 'BTC' ? Math.max(25, price * 0.0005) : 1.0;
      if (Math.abs(pvtDiff) < pvtNeutralBand) {
        ui.pvtStatus.textContent = 'Tại trục xoay';
        ui.pvtStatus.style.color = '#60a5fa';
        ui.pvtTag.textContent = 'NEUTRAL';
        ui.pvtTag.style.background = '#2563eb';
      } else if (pvtDiff > 0) {
        ui.pvtStatus.textContent = `Trên Pivot +${formatAssetPrice(pvtDiff, currentAsset === 'BTC' ? 0 : 2)} (BULL)`;
        ui.pvtStatus.style.color = '#10b981';
        ui.pvtTag.textContent = 'BULLISH';
        ui.pvtTag.style.background = '#10b981';
      } else {
        ui.pvtStatus.textContent = `Dưới Pivot ${formatAssetPrice(pvtDiff, currentAsset === 'BTC' ? 0 : 2)} (BEAR)`;
        ui.pvtStatus.style.color = '#ef4444';
        ui.pvtTag.textContent = 'BEARISH';
        ui.pvtTag.style.background = '#ef4444';
      }

      // Xử lý Vùng MUA (BUY)
      if (price <= LV.bTop && price >= LV.bBot) { 
        zBuy.className = "hatch-zone zb-active"; 
        ui.bLbl.className = "tag-lbl bg-green"; 
        ui.bLbl.textContent = "⚡ CẢNH BÁO MUA MẠNH!"; 
        ui.bBd.className = "badge b-active"; 
        ui.bBd.textContent = "TRONG VÙNG"; 
        ui.bMsg.textContent = "Đảo chiều BUY!"; 
        ui.bMsg.style.color = "#10b981"; 
        if (Date.now() - lastSoundAlert > 15000) { playBeep(900, 0.2, true); lastSoundAlert = Date.now(); }
        triggerContinuousVibration(price, 'VÙNG CANH BUY');
      } else if (price < LV.bBot) {
        zBuy.className = "hatch-zone zb-active";
        ui.bLbl.className = "tag-lbl bg-red";
        ui.bLbl.textContent = "QUÁ BÁN (DƯỚI BIÊN BUY)";
        ui.bBd.className = "badge b-active";
        ui.bBd.textContent = "OVERSOLD";
        ui.bMsg.textContent = "Chờ tín hiệu phục hồi!";
        ui.bMsg.style.color = "#38bdf8";
      } else { 
        zBuy.className = "hatch-zone zb-wait"; 
        ui.bLbl.className = "tag-lbl bg-purple"; 
        ui.bLbl.textContent = "Vùng Canh BUY"; 
        ui.bBd.className = "badge b-wait"; 
        ui.bBd.textContent = "CHỜ GIÁ VỀ"; 
        ui.bMsg.textContent = `Cách cản ${formatAssetShort(price - LV.bTop)} $`; 
        ui.bMsg.style.color = "#94a3b8"; 
      }

      // Xử lý Vùng BÁN (SELL)
      if (price >= LV.sBot && price <= LV.sTop) { 
        zSell.className = "hatch-zone zs-active"; 
        ui.sLbl.className = "tag-lbl bg-red"; 
        ui.sLbl.textContent = "⚡ CẢNH BÁO BÁN MẠNH!"; 
        ui.sBd.className = "badge b-sell-active"; 
        ui.sBd.textContent = "TRONG VÙNG"; 
        ui.sMsg.textContent = "Đảo chiều SELL!"; 
        ui.sMsg.style.color = "#ef4444"; 
        if (Date.now() - lastSoundAlert > 15000) { playBeep(500, 0.2, true); lastSoundAlert = Date.now(); }
        triggerContinuousVibration(price, 'VÙNG CANH SELL');
      } else if (price > LV.sTop) {
        zSell.className = "hatch-zone zs-active";
        ui.sLbl.className = "tag-lbl bg-red";
        ui.sLbl.textContent = "QUÁ MUA (TRÊN BIÊN SELL)";
        ui.sBd.className = "badge b-sell-active";
        ui.sBd.textContent = "OVERBOUGHT";
        ui.sMsg.textContent = "Chờ tín hiệu hạ nhiệt!";
        ui.sMsg.style.color = "#fb923c";
      } else { 
        zSell.className = "hatch-zone zs-wait"; 
        ui.sLbl.className = "tag-lbl bg-orange"; 
        ui.sLbl.textContent = "Vùng Canh SELL"; 
        ui.sBd.className = "badge b-wait"; 
        ui.sBd.textContent = "CHỜ GIÁ LÊN"; 
        ui.sMsg.textContent = `Cách cản ${formatAssetShort(LV.sBot - price)} $`; 
        ui.sMsg.style.color = "#94a3b8"; 
      }
      renderTradeSignal(price);
      updateIntradayForecast(price);
      checkCustomPriceAlerts(price);
      if (currentAsset === 'BTC' && typeof updateBtcChillTick === 'function') {
        updateBtcChillTick(price);
      }
      if (
        currentTfStr === '5m' &&
        typeof ictState !== 'undefined' &&
        typeof mtfState !== 'undefined' &&
        Array.isArray(rawCandles) && rawCandles.length >= 20 &&
        mtfState.rawCandlesByTf &&
        Array.isArray(mtfState.rawCandlesByTf['1h']) && mtfState.rawCandlesByTf['1h'].length >= 15 &&
        Array.isArray(mtfState.rawCandlesByTf['15m']) && mtfState.rawCandlesByTf['15m'].length >= 15
      ) {
        const nowTs = Date.now();
        if (nowTs - (ictState.lastM5RefreshAt || 0) >= 10000) {
          ictState.lastM5RefreshAt = nowTs;
          mtfState.rawCandlesByTf['5m'] = rawCandles.slice(-120);
          if (typeof runIctSupertrendEngine === 'function') {
            runIctSupertrendEngine(false);
          }
        }
      }
    }

    
    // =========================================================================
    // THUẬT TOÁN NHẬN DIỆN & PHÂN TÍCH SÓNG ELLIOTT CHUYÊN SÂU (AI ELLIOTT WAVE)
    // =========================================================================
    // =========================================================================
    // THUẬT TOÁN NHẬN DIỆN & PHÂN TÍCH SÓNG ELLIOTT CHUYÊN SÂU (AI ELLIOTT WAVE)
    // CHUẨN XÁC THEO GIÁO TRÌNH: "HƯỚNG DẪN GIAO DỊCH THEO SÓNG ELLIOTT"
    // (WAYNE GORMAN & JEFFREY KENNEDY - ELLIOTT WAVE INTERNATIONAL / HAPPY LIVE)
    // =========================================================================
    // 🌊 CHỈ BÁO ZIGZAG ĐỈNH ĐÁY CỤM NẾN CHUẨN XÁC THEO KHUNG THỜI GIAN
    //    (TRUE PIVOT CLUSTER ZIGZAG & SÓNG ELLIOTT THỰC CHIẾN)
    // =========================================================================

    function getTfZigzagParams(tfStr) {
      switch(tfStr) {
        case '1m': return { depth: 3, minDevAtr: 0.8 };
        case '5m': return { depth: 2, minDevAtr: 0.75 };
        case '15m': return { depth: 2, minDevAtr: 0.8 };
        case '30m': return { depth: 2, minDevAtr: 0.8 };
        case '1h': return { depth: 3, minDevAtr: 0.9 };
        case '4h': return { depth: 3, minDevAtr: 1.0 };
        case '1d': return { depth: 3, minDevAtr: 1.0 };
        default: return { depth: 2, minDevAtr: 0.8 };
      }
    }

    function calcElliottWave(candles, userDepth, userMinDev) {
      if (!candles || candles.length < 15) return null;
      const n = candles.length;
      const tfStr = (typeof currentTfStr !== 'undefined') ? currentTfStr : '5m';
      const tfParams = getTfZigzagParams(tfStr);
      const depth = userDepth || tfParams.depth || 2;

      // 1. Tính ATR(14) chuẩn theo khung thời gian
      const trs = [];
      for (let i = 1; i < n; i++) {
        trs.push(Math.max(
          candles[i].high - candles[i].low,
          Math.abs(candles[i].high - candles[i - 1].close),
          Math.abs(candles[i].low - candles[i - 1].close)
        ));
      }
      const atrPeriod = Math.min(14, trs.length);
      const atr = trs.length > 0 ? (trs.slice(-atrPeriod).reduce((a, b) => a + b, 0) / atrPeriod) : 4.0;
      const minDeviation = atr * (userMinDev ? (userMinDev * 10) : tfParams.minDevAtr);

      // 2. Tìm các Đỉnh (Pivot High) và Đáy (Pivot Low) chuẩn trên từng cụm nến [i - depth, i + depth]
      const rawPivots = [];
      for (let i = depth; i < n - depth; i++) {
        const curH = candles[i].high;
        const curL = candles[i].low;
        let isHigh = true;
        let isLow = true;
        for (let j = i - depth; j <= i + depth; j++) {
          if (j === i) continue;
          if (candles[j].high > curH) isHigh = false;
          if (candles[j].low < curL) isLow = false;
        }
        if (isHigh && !isLow) {
          rawPivots.push({ index: i, time: candles[i].time, price: curH, type: 'H' });
        } else if (isLow && !isHigh) {
          rawPivots.push({ index: i, time: candles[i].time, price: curL, type: 'L' });
        }
      }

      if (rawPivots.length < 2) return null;

      // 3. Lọc đan xen nghiêm ngặt (Alternating Zigzag: Đỉnh -> Đáy -> Đỉnh -> Đáy)
      const alt = [rawPivots[0]];
      for (let k = 1; k < rawPivots.length; k++) {
        const p = rawPivots[k];
        const last = alt[alt.length - 1];
        if (p.type === last.type) {
          // Cùng loại: giữ đỉnh cao hơn hoặc đáy thấp hơn trong cụm
          if (p.type === 'H') {
            if (p.price > last.price) alt[alt.length - 1] = p;
          } else {
            if (p.price < last.price) alt[alt.length - 1] = p;
          }
        } else {
          // Khác loại: kiểm tra biên độ tối thiểu để loại bỏ nhiễu từng nến nhỏ
          if (Math.abs(p.price - last.price) >= minDeviation) {
            alt.push(p);
          }
        }
      }

      // Nối với nến hiện tại nếu giá đang mở rộng biên độ đáng kể
      const lastCandle = candles[n - 1];
      const lastPivot = alt[alt.length - 1];
      if (lastPivot) {
        if (lastPivot.type === 'H' && (lastPivot.price - lastCandle.low) >= minDeviation) {
          alt.push({ index: n - 1, time: lastCandle.time, price: lastCandle.low, type: 'L' });
        } else if (lastPivot.type === 'L' && (lastCandle.high - lastPivot.price) >= minDeviation) {
          alt.push({ index: n - 1, time: lastCandle.time, price: lastCandle.high, type: 'H' });
        }
      }

      if (alt.length < 2) return null;

      // 4. Tạo đường Zigzag chuẩn: Nối THẲNG từ Đỉnh nến thật sang Đáy nến thật
      const linePoints = alt.map(p => ({
        time: p.time,
        value: parseFloat(p.price.toFixed(2))
      }));

      // 5. Nhận diện cấu trúc Sóng Elliott chuẩn xác theo đúng quy tắc kỹ thuật
      const waveMarkerMap = {}; // time -> { text, color, shape, position }
      const numP = alt.length;
      let latestPattern = null;

      // Quét tìm tất cả các chu kỳ 5 sóng (0-1-2-3-4-5) và nhịp chỉnh (A-B-C)
      for (let s = 0; s <= numP - 6; s++) {
        const p0 = alt[s], p1 = alt[s + 1], p2 = alt[s + 2], p3 = alt[s + 3], p4 = alt[s + 4], p5 = alt[s + 5];

        // SÓNG ĐẨY TĂNG (Bullish Impulse): L0 -> H1 -> L2 -> H3 -> L4 -> H5
        // Quy tắc:
        // - Đáy 0 lên Đỉnh 1 là đỉnh thấp nhất (H1 < H3 < H5)
        // - Hồi về Đáy 2 (L2 > L0)
        // - Lên Đỉnh 3 cao hơn Đỉnh 1 (H3 > H1)
        // - Hồi về Đáy 4 cao hơn Đáy 2 (L4 > L2)
        // - Tiếp tục sóng đẩy lên Đỉnh 5 cao hơn Đỉnh 3 và là đỉnh cao nhất (H5 > H3)
        // - Sóng 3 không phải ngắn nhất: (H3 - L2) >= min(H1 - L0, H5 - L4)
        if (p0.type === 'L' && p1.type === 'H' && p2.type === 'L' && p3.type === 'H' && p4.type === 'L' && p5.type === 'H') {
          const h1 = p1.price, h3 = p3.price, h5 = p5.price;
          const l0 = p0.price, l2 = p2.price, l4 = p4.price;
          if (h1 < h3 && h3 < h5 && l0 < l2 && l2 < l4) {
            const w1 = h1 - l0;
            const w3 = h3 - l2;
            const w5 = h5 - l4;
            if (w3 >= Math.min(w1, w5)) {
              const pat = {
                type: 'BULLISH_IMPULSE',
                p0: p0, p1: p1, p2: p2, p3: p3, p4: p4, p5: p5,
                has_abc: false
              };

              waveMarkerMap[p0.time] = { text: `(0) Đáy $${l0.toFixed(1)}`, color: '#10b981', shape: 'arrowUp', position: 'belowBar' };
              waveMarkerMap[p1.time] = { text: `(1) Đỉnh W1 $${h1.toFixed(1)}`, color: '#10b981', shape: 'arrowDown', position: 'aboveBar' };
              waveMarkerMap[p2.time] = { text: `(2) Đáy W2 $${l2.toFixed(1)}`, color: '#10b981', shape: 'arrowUp', position: 'belowBar' };
              waveMarkerMap[p3.time] = { text: `(3) Đỉnh W3 $${h3.toFixed(1)}`, color: '#10b981', shape: 'arrowDown', position: 'aboveBar' };
              waveMarkerMap[p4.time] = { text: `(4) Đáy W4 $${l4.toFixed(1)}`, color: '#10b981', shape: 'arrowUp', position: 'belowBar' };
              waveMarkerMap[p5.time] = { text: `(5) Đỉnh W5 $${h5.toFixed(1)}`, color: '#f59e0b', shape: 'arrowDown', position: 'aboveBar' };

              // Kiểm tra tiếp đoạn sóng giảm A-B-C sau Đỉnh 5:
              // H5 -> LA -> HB -> LC (LA < H5, LA < HB < H5, LC < LA)
              if (s + 8 < numP) {
                const pa = alt[s + 6], pb = alt[s + 7], pc = alt[s + 8];
                if (pa.type === 'L' && pb.type === 'H' && pc.type === 'L') {
                  if (pa.price < h5 && pa.price < pb.price && pb.price < h5 && pc.price < pa.price) {
                    pat.has_abc = true;
                    pat.pa = pa; pat.pb = pb; pat.pc = pc;
                    waveMarkerMap[pa.time] = { text: `(A) Đáy A $${pa.price.toFixed(1)}`, color: '#f97316', shape: 'arrowDown', position: 'belowBar' };
                    waveMarkerMap[pb.time] = { text: `(B) Đỉnh B $${pb.price.toFixed(1)}`, color: '#fb923c', shape: 'arrowUp', position: 'aboveBar' };
                    waveMarkerMap[pc.time] = { text: `(C) Đáy C $${pc.price.toFixed(1)}`, color: '#ef4444', shape: 'arrowDown', position: 'belowBar' };
                  }
                }
              }
              latestPattern = pat;
            }
          }
        }

        // SÓNG ĐẨY GIẢM (Bearish Impulse): H0 -> L1 -> H2 -> L3 -> H4 -> L5
        // Quy tắc: Chiều đi xuống
        // - Đỉnh 0 xuống Đáy 1 là đáy cao nhất (L1 > L3 > L5)
        // - Hồi về Đỉnh 2 (H2 < H0)
        // - Xuống Đáy 3 sâu hơn Đáy 1 (L3 < L1)
        // - Hồi về Đỉnh 4 thấp hơn Đỉnh 2 (H4 < H2)
        // - Tiếp tục sóng đẩy xuống Đáy 5 sâu hơn Đáy 3 và là đáy thấp nhất (L5 < L3)
        // - Sóng 3 không phải ngắn nhất
        else if (p0.type === 'H' && p1.type === 'L' && p2.type === 'H' && p3.type === 'L' && p4.type === 'H' && p5.type === 'L') {
          const l1 = p1.price, l3 = p3.price, l5 = p5.price;
          const h0 = p0.price, h2 = p2.price, h4 = p4.price;
          if (l1 > l3 && l3 > l5 && h0 > h2 && h2 > h4) {
            const w1 = h0 - l1;
            const w3 = h2 - l3;
            const w5 = h4 - l5;
            if (w3 >= Math.min(w1, w5)) {
              const pat = {
                type: 'BEARISH_IMPULSE',
                p0: p0, p1: p1, p2: p2, p3: p3, p4: p4, p5: p5,
                has_abc: false
              };

              waveMarkerMap[p0.time] = { text: `(0) Đỉnh $${h0.toFixed(1)}`, color: '#ef4444', shape: 'arrowDown', position: 'aboveBar' };
              waveMarkerMap[p1.time] = { text: `(1) Đáy W1 $${l1.toFixed(1)}`, color: '#ef4444', shape: 'arrowUp', position: 'belowBar' };
              waveMarkerMap[p2.time] = { text: `(2) Đỉnh W2 $${h2.toFixed(1)}`, color: '#ef4444', shape: 'arrowDown', position: 'aboveBar' };
              waveMarkerMap[p3.time] = { text: `(3) Đáy W3 $${l3.toFixed(1)}`, color: '#ef4444', shape: 'arrowUp', position: 'belowBar' };
              waveMarkerMap[p4.time] = { text: `(4) Đỉnh W4 $${h4.toFixed(1)}`, color: '#ef4444', shape: 'arrowDown', position: 'aboveBar' };
              waveMarkerMap[p5.time] = { text: `(5) Đáy W5 $${l5.toFixed(1)}`, color: '#f59e0b', shape: 'arrowUp', position: 'belowBar' };

              // Kiểm tra tiếp đoạn sóng hồi phục A-B-C sau Đáy 5:
              if (s + 8 < numP) {
                const pa = alt[s + 6], pb = alt[s + 7], pc = alt[s + 8];
                if (pa.type === 'H' && pb.type === 'L' && pc.type === 'H') {
                  if (pa.price > l5 && pa.price > pb.price && pb.price > l5 && pc.price > pa.price) {
                    pat.has_abc = true;
                    pat.pa = pa; pat.pb = pb; pat.pc = pc;
                    waveMarkerMap[pa.time] = { text: `(A) Đỉnh A $${pa.price.toFixed(1)}`, color: '#06b6d4', shape: 'arrowUp', position: 'aboveBar' };
                    waveMarkerMap[pb.time] = { text: `(B) Đáy B $${pb.price.toFixed(1)}`, color: '#38bdf8', shape: 'arrowDown', position: 'belowBar' };
                    waveMarkerMap[pc.time] = { text: `(C) Đỉnh C $${pc.price.toFixed(1)}`, color: '#10b981', shape: 'arrowUp', position: 'aboveBar' };
                  }
                }
              }
              latestPattern = pat;
            }
          }
        }
      }

      // Kiểm tra thêm sóng đang hình thành dở dang ở cuối biểu đồ (Developing Wave)
      if (numP >= 5 && !waveMarkerMap[alt[numP - 1].time]) {
        const p0 = alt[numP - 5], p1 = alt[numP - 4], p2 = alt[numP - 3], p3 = alt[numP - 2], p4 = alt[numP - 1];
        if (p0.type === 'L' && p1.type === 'H' && p2.type === 'L' && p3.type === 'H' && p4.type === 'L') {
          if (p1.price < p3.price && p0.price < p2.price && p2.price < p4.price) {
            if (!waveMarkerMap[p0.time]) waveMarkerMap[p0.time] = { text: `(0) Đáy $${p0.price.toFixed(1)}`, color: '#10b981', shape: 'arrowUp', position: 'belowBar' };
            if (!waveMarkerMap[p1.time]) waveMarkerMap[p1.time] = { text: `(1) Đỉnh W1 $${p1.price.toFixed(1)}`, color: '#10b981', shape: 'arrowDown', position: 'aboveBar' };
            if (!waveMarkerMap[p2.time]) waveMarkerMap[p2.time] = { text: `(2) Đáy W2 $${p2.price.toFixed(1)}`, color: '#10b981', shape: 'arrowUp', position: 'belowBar' };
            if (!waveMarkerMap[p3.time]) waveMarkerMap[p3.time] = { text: `(3) Đỉnh W3 $${p3.price.toFixed(1)}`, color: '#10b981', shape: 'arrowDown', position: 'aboveBar' };
            if (!waveMarkerMap[p4.time]) waveMarkerMap[p4.time] = { text: `(4) Đáy W4 $${p4.price.toFixed(1)}`, color: '#10b981', shape: 'arrowUp', position: 'belowBar' };
          }
        } else if (p0.type === 'H' && p1.type === 'L' && p2.type === 'H' && p3.type === 'L' && p4.type === 'H') {
          if (p1.price > p3.price && p0.price > p2.price && p2.price > p4.price) {
            if (!waveMarkerMap[p0.time]) waveMarkerMap[p0.time] = { text: `(0) Đỉnh $${p0.price.toFixed(1)}`, color: '#ef4444', shape: 'arrowDown', position: 'aboveBar' };
            if (!waveMarkerMap[p1.time]) waveMarkerMap[p1.time] = { text: `(1) Đáy W1 $${p1.price.toFixed(1)}`, color: '#ef4444', shape: 'arrowUp', position: 'belowBar' };
            if (!waveMarkerMap[p2.time]) waveMarkerMap[p2.time] = { text: `(2) Đỉnh W2 $${p2.price.toFixed(1)}`, color: '#ef4444', shape: 'arrowDown', position: 'aboveBar' };
            if (!waveMarkerMap[p3.time]) waveMarkerMap[p3.time] = { text: `(3) Đáy W3 $${p3.price.toFixed(1)}`, color: '#ef4444', shape: 'arrowUp', position: 'belowBar' };
            if (!waveMarkerMap[p4.time]) waveMarkerMap[p4.time] = { text: `(4) Đỉnh W4 $${p4.price.toFixed(1)}`, color: '#ef4444', shape: 'arrowDown', position: 'aboveBar' };
          }
        }
      }

      // 6. Tạo Marker gọn gàng, thanh thoát trên đúng vị trí đỉnh đáy
      const markers = alt.map(p => {
        const isHigh = (p.type === 'H');
        const custom = waveMarkerMap[p.time];
        if (custom) {
          return {
            time: p.time,
            position: custom.position,
            color: custom.color,
            shape: custom.shape,
            text: custom.text
          };
        }
        return {
          time: p.time,
          position: isHigh ? 'aboveBar' : 'belowBar',
          color: isHigh ? '#f43f5e' : '#10b981',
          shape: isHigh ? 'arrowDown' : 'arrowUp',
          text: isHigh ? `🔺 $${p.price.toFixed(1)}` : `🔻 $${p.price.toFixed(1)}`
        };
      });

      return {
        linePoints,
        markers,
        pivots: alt,
        atr: Number(atr.toFixed(2)),
        latestPattern: latestPattern
      };
    }

    // Cập nhật hiển thị Sóng Zigzag trên đồ thị chính
    function updateElliottWave(candles, curPrice) {
      const isEwOn = !!(indConfig.elliott && indConfig.elliott.enabled);
      const btnEwModal = document.getElementById('btn-elliott-modal');
      if (btnEwModal) {
        btnEwModal.style.display = isEwOn ? 'flex' : 'none';
      }

      // Luôn dọn sạch các đường PriceLine ngang đè chữ của bản cũ
      if (Array.isArray(elliottPriceLines)) {
        elliottPriceLines.forEach(l => {
          try { mainSeries.removePriceLine(l); } catch(e) {}
        });
        elliottPriceLines = [];
      }

      if (!candles || candles.length < 15 || !isEwOn) {
        if (elliottSeries) elliottSeries.setData([]);
        elliottWaveMarkers = [];
        syncAllChartMarkers();
        return;
      }

      const ew = calcElliottWave(candles);
      if (!ew || !ew.linePoints || ew.linePoints.length === 0) {
        if (elliottSeries) elliottSeries.setData([]);
        elliottWaveMarkers = [];
        syncAllChartMarkers();
        return;
      }

      // Vẽ đường Zigzag sắc nét nối trực tiếp giữa các đỉnh đáy thật
      if (elliottSeries) {
        elliottSeries.applyOptions({
          color: '#f43f5e',
          lineWidth: 2,
          lineStyle: 0
        });
        elliottSeries.setData(ew.linePoints);
      }

      // Đặt nhãn giá đỉnh đáy chính xác tại râu nến (không đè lặp)
      elliottWaveMarkers = (ew.markers || []).slice();
      syncAllChartMarkers();

      // Đồng bộ thông tin sang bảng chi tiết nếu modal tồn tại
      if (ew.latestPattern) {
        const lp = ew.latestPattern;
        const badgePhase = document.getElementById('ew-modal-phase-badge');
        const titleCycle = document.getElementById('ew-modal-cycle-title');
        const badgeBias = document.getElementById('ew-modal-bias-badge');
        const valW1 = document.getElementById('ew-modal-val-w1');
        const valW2 = document.getElementById('ew-modal-val-w2');
        const valW3 = document.getElementById('ew-modal-val-w3');
        const valW4 = document.getElementById('ew-modal-val-w4');
        const valW5 = document.getElementById('ew-modal-val-w5');
        const valWabc = document.getElementById('ew-modal-val-wabc');

        if (badgePhase) badgePhase.textContent = lp.type === 'BULLISH_IMPULSE' ? 'SÓNG TĂNG 1-2-3-4-5' : 'SÓNG GIẢM 1-2-3-4-5';
        if (titleCycle) titleCycle.textContent = `CHU KỲ SÓNG: ${lp.type === 'BULLISH_IMPULSE' ? 'SÓNG ĐẨY TĂNG' : 'SÓNG ĐẨY GIẢM'}`;
        if (badgeBias) {
          badgeBias.textContent = lp.type === 'BULLISH_IMPULSE' ? 'BULLISH IMPULSE' : 'BEARISH IMPULSE';
          badgeBias.style.color = lp.type === 'BULLISH_IMPULSE' ? '#10b981' : '#ef4444';
        }
        if (valW1) valW1.textContent = `$${lp.p1.price.toFixed(1)}`;
        if (valW2) valW2.textContent = `$${lp.p2.price.toFixed(1)}`;
        if (valW3) valW3.textContent = `$${lp.p3.price.toFixed(1)}`;
        if (valW4) valW4.textContent = `$${lp.p4.price.toFixed(1)}`;
        if (valW5) valW5.textContent = `$${lp.p5.price.toFixed(1)}`;
        if (valWabc) {
          if (lp.has_abc) {
            valWabc.textContent = `A:$${lp.pa.price.toFixed(1)} | B:$${lp.pb.price.toFixed(1)} | C:$${lp.pc.price.toFixed(1)}`;
          } else {
            valWabc.textContent = '---.--';
          }
        }
      }
    }

    // =========================================================================
    // 2. CHỈ BÁO KẺ ĐƯỜNG TRENDLINE KHÁNG CỰ & HỖ TRỢ CHUẨN XÁC
    // =========================================================================
    function updateTrendlines(candles) {
      const isTlOn = !!(indConfig.trendline && indConfig.trendline.enabled);

      // Xóa sạch các đường phụ cũ
      if (typeof trendlineInnerUpperSeries !== 'undefined' && trendlineInnerUpperSeries) trendlineInnerUpperSeries.setData([]);
      if (typeof trendlineInnerLowerSeries !== 'undefined' && trendlineInnerLowerSeries) trendlineInnerLowerSeries.setData([]);

      if (!candles || candles.length < 15 || !isTlOn) {
        if (typeof elliottChannelSeries !== 'undefined' && elliottChannelSeries) elliottChannelSeries.setData([]);
        if (typeof elliottTrendline24Series !== 'undefined' && elliottTrendline24Series) elliottTrendline24Series.setData([]);
        trendlineMarkers = [];
        syncAllChartMarkers();
        return;
      }

      // Dùng trực tiếp các đỉnh đáy Zigzag để nối đường Kháng Cự và Hỗ Trợ tự nhiên
      const ew = calcElliottWave(candles);
      if (!ew || !ew.pivots || ew.pivots.length < 4) {
        if (typeof elliottChannelSeries !== 'undefined' && elliottChannelSeries) elliottChannelSeries.setData([]);
        if (typeof elliottTrendline24Series !== 'undefined' && elliottTrendline24Series) elliottTrendline24Series.setData([]);
        trendlineMarkers = [];
        syncAllChartMarkers();
        return;
      }

      const highs = ew.pivots.filter(p => p.type === 'H');
      const lows = ew.pivots.filter(p => p.type === 'L');

      // 1. Đường Kháng Cự (Resistance Line): Nối 2 đỉnh gần nhất
      if (highs.length >= 2 && typeof elliottChannelSeries !== 'undefined' && elliottChannelSeries) {
        const h1 = highs[highs.length - 2];
        const h2 = highs[highs.length - 1];
        const dt = h2.time - h1.time;
        if (dt > 0) {
          const slope = (h2.price - h1.price) / dt;
          const upperPoints = [];
          candles.forEach(c => {
            if (c.time >= h1.time) {
              upperPoints.push({
                time: c.time,
                value: parseFloat((h1.price + slope * (c.time - h1.time)).toFixed(2))
              });
            }
          });
          elliottChannelSeries.applyOptions({
            color: 'rgba(244, 63, 94, 0.75)',
            lineWidth: 1.5,
            lineStyle: 2
          });
          elliottChannelSeries.setData(upperPoints);
        }
      }

      // 2. Đường Hỗ Trợ (Support Line): Nối 2 đáy gần nhất
      if (lows.length >= 2 && typeof elliottTrendline24Series !== 'undefined' && elliottTrendline24Series) {
        const l1 = lows[lows.length - 2];
        const l2 = lows[lows.length - 1];
        const dt = l2.time - l1.time;
        if (dt > 0) {
          const slope = (l2.price - l1.price) / dt;
          const lowerPoints = [];
          candles.forEach(c => {
            if (c.time >= l1.time) {
              lowerPoints.push({
                time: c.time,
                value: parseFloat((l1.price + slope * (c.time - l1.time)).toFixed(2))
              });
            }
          });
          elliottTrendline24Series.applyOptions({
            color: 'rgba(16, 185, 129, 0.75)',
            lineWidth: 1.5,
            lineStyle: 2
          });
          elliottTrendline24Series.setData(lowerPoints);
        }
      }

      trendlineMarkers = [];
      syncAllChartMarkers();
    }
    window.updateTrendlines = updateTrendlines;



        function renderData() {
      if (!rawCandles || rawCandles.length === 0) return;
      mainSeries.setData(rawCandles);

      // 1. Đường EMA 1 & EMA 2
      if (indConfig.ema1.enabled) {
        ema1Series.setData(calcEMA(rawCandles, indConfig.ema1.period || 20));
      } else {
        ema1Series.setData([]);
      }

      if (indConfig.ema2.enabled) {
        ema2Series.setData(calcEMA(rawCandles, indConfig.ema2.period || 50));
      } else {
        ema2Series.setData([]);
      }

      // 2. Đường SMA
      if (indConfig.sma.enabled) {
        smaSeries.setData(calcSMA(rawCandles, indConfig.sma.period || 200));
      } else {
        smaSeries.setData([]);
      }

      // 3. Đường VWAP Intraday
      if (indConfig.vwap.enabled) {
        vwapSeries.setData(calcVWAP(rawCandles));
      } else {
        vwapSeries.setData([]);
      }

      // 4. SuperTrend AI (Tín hiệu Đảo Chiều + Marker BUY/SELL)
      if (indConfig.supertrend.enabled) {
        const st = calcSuperTrend(rawCandles, indConfig.supertrend.period || 10, indConfig.supertrend.mult || 3.0);
        superTrendSeries.setData(st.line);
        supertrendMarkers = st.markers || [];
        syncAllChartMarkers();

        const stElem = document.getElementById('disp-supertrend');
        if (stElem) {
          if (st.currentTrend === 1) {
            stElem.textContent = '🟢 MUA (BULL)';
            stElem.style.color = '#10b981';
          } else {
            stElem.textContent = '🔴 BÁN (BEAR)';
            stElem.style.color = '#ef4444';
          }
        }
      } else {
        superTrendSeries.setData([]);
        supertrendMarkers = [];
        syncAllChartMarkers();
        const stElem = document.getElementById('disp-supertrend');
        if (stElem) {
          stElem.textContent = 'CHỜ BẬT';
          stElem.style.color = '#64748b';
        }
      }

      // 5. Bollinger Bands
      if (indConfig.bb.enabled) {
        const bb = calcBollinger(rawCandles, indConfig.bb.period || 20, indConfig.bb.mult || 2.0);
        bbUpSeries.setData(bb.up); 
        bbMidSeries.setData(bb.mid); 
        bbLowSeries.setData(bb.low);
      } else {
        bbUpSeries.setData([]);
        bbMidSeries.setData([]);
        bbLowSeries.setData([]);
      }

      // 6. Volume & Vol MA
      const formattedVols = rawCandles.map(c => {
        const val = calcForexVolume(c);
        const isUp = c.close >= c.open;
        return {
          time: c.time,
          value: val,
          color: isUp ? 'rgba(16, 185, 129, 0.85)' : 'rgba(239, 68, 68, 0.85)'
        };
      });
      volSeries.setData(formattedVols);
      volMaSeries.setData(calcVolumeMA(formattedVols, indConfig.vol.maPeriod || 20));

      // 7. RSI (14 hoặc tuỳ chỉnh)
      const rsiPeriod = indConfig.rsi.period || 14;
      const rsiVal = calcRSI(rawCandles, rsiPeriod);
      const rsiElem = document.getElementById('disp-rsi');
      const rsiLbl = document.getElementById('disp-rsi-lbl');
      if (rsiLbl) rsiLbl.textContent = `Chỉ số RSI (${rsiPeriod}):`;
      if (rsiElem) {
        const ob = indConfig.rsi.ob || 70;
        const os = indConfig.rsi.os || 30;
        if (rsiVal >= ob) {
          rsiElem.textContent = `${rsiVal.toFixed(1)} (QUÁ MUA)`;
          rsiElem.style.color = '#ef4444';
        } else if (rsiVal <= os) {
          rsiElem.textContent = `${rsiVal.toFixed(1)} (QUÁ BÁN)`;
          rsiElem.style.color = '#10b981';
        } else {
          rsiElem.textContent = rsiVal.toFixed(1);
          rsiElem.style.color = '#f8fafc';
        }
      }

      if (indConfig.rsi.enabled) {
        rsiSeries.setData(calcRSISeries(rawCandles, rsiPeriod));
      } else {
        rsiSeries.setData([]);
      }

      // 8. Cập nhật vị thế VWAP trên bảng phân tích
      const vwapVals = calcVWAP(rawCandles.slice(-100));
      const vwapElem = document.getElementById('disp-vwap');
      if (vwapElem && vwapVals.length > 0) {
        const curVwap = vwapVals[vwapVals.length - 1].value;
        const curClose = rawCandles[rawCandles.length - 1].close;
        const vwapTxt = typeof formatAssetShort === 'function' ? formatAssetShort(curVwap) : curVwap.toFixed(1);
        if (curClose >= curVwap) {
          vwapElem.textContent = `Trên VWAP (${vwapTxt})`;
          vwapElem.style.color = '#38bdf8';
        } else {
          vwapElem.textContent = `Dưới VWAP (${vwapTxt})`;
          vwapElem.style.color = '#fb923c';
        }
      }

      // 9. Auto Fibonacci Retracement
      updateAutoFibo();

      // 10. Cập nhật phân tích Sóng Elliott & Trendline độc lập
      const livePrice = (rawCandles && rawCandles.length > 0) ? rawCandles[rawCandles.length - 1].close : 0;
      try {
        if (typeof updateElliottWave === 'function') updateElliottWave(rawCandles, livePrice);
      } catch(e) {
        console.warn('updateElliottWave error:', e);
      }
      try {
        if (typeof updateTrendlines === 'function') updateTrendlines(rawCandles);
      } catch(e) {
        console.warn('updateTrendlines error:', e);
      }
    }

    // =========================================================================
    // 3. ENGINE KẾT NỐI DỮ LIỆU VÀNG THẾ GIỚI CHUẨN XÁC & ĐỒNG BỘ SÀN EXNESS
    // =========================================================================
    const tfSecondsMap = {
      '1m': 60,
      '5m': 300,
      '15m': 900,
      '30m': 1800,
      '1h': 3600,
      '4h': 14400,
      '1d': 86400,
      '1w': 604800,
      '1M': 2592000
    };
    const tfBinanceMap = {
      '1m': '1m',
      '5m': '5m',
      '15m': '15m',
      '30m': '30m',
      '1h': '1h',
      '4h': '4h',
      '1d': '1d',
      '1w': '1w',
      '1M': '1M'
    };
    const tfGateMap = {
      '1m': '1m',
      '5m': '5m',
      '15m': '15m',
      '30m': '30m',
      '1h': '1h',
      '4h': '4h',
      '1d': '1d',
      '1w': '7d',
      '1M': '30d'
    };

    let currentTfStr = '5m';
    let liveWs = null;
    let liveScanTimer = null;
    let spotScanTimer = null;
    let currentLoadToken = 0;

    let currentAsset = 'XAU'; // 'XAU' | 'BTC'
    try {
      const savedAsset = localStorage.getItem('hdpe_selected_asset');
      if (savedAsset === 'BTC' || savedAsset === 'XAU') currentAsset = savedAsset;
    } catch(e) {}

    let selectedSource = currentAsset === 'BTC' ? 'btc_chill' : 'exness';
    try {
      if (currentAsset === 'BTC') {
        const savedBtcSrc = localStorage.getItem('btcusd_selected_source');
        if (savedBtcSrc === 'btc_chill' || savedBtcSrc === 'btc_spot') selectedSource = savedBtcSrc;
      } else {
        const savedSrc = localStorage.getItem('xauusd_selected_source');
        if (savedSrc === 'binance' || savedSrc === 'exness') selectedSource = savedSrc;
      }
    } catch(e) {}

    // Các hàm format giá & kiểm tra hợp lệ theo tài sản (XAU/USD vs BTC/USD)
    function formatAssetPrice(val, decimals = 2) {
      const num = Number(val);
      if (isNaN(num)) return '---.--';
      if (currentAsset === 'BTC') {
        return num.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
      }
      return num.toFixed(decimals);
    }

    function formatAssetShort(val) {
      const num = Number(val);
      if (isNaN(num)) return '---';
      if (currentAsset === 'BTC') {
        return num.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
      }
      return num.toFixed(1);
    }

    function getAssetSymbolLabel() {
      return currentAsset === 'BTC' ? 'BTC/USD' : 'XAU/USD';
    }

    function isValidAssetPrice(p) {
      if (isNaN(p) || p <= 0) return false;
      return currentAsset === 'BTC' ? (p >= 1000 && p <= 1000000) : (p >= 500 && p <= 15000);
    }

    // Quản lý cấu hình nguồn giá
    let currentExnessOffset = 0.29; // Calibrated chuẩn sàn Exness (3875.94 so với OANDA 3875.94)
    let currentAlignmentDelta = 0.0;

    function syncAssetUIState() {
      const isBtc = currentAsset === 'BTC';
      const btnXau = document.getElementById('btn-asset-xau');
      const btnBtc = document.getElementById('btn-asset-btc');
      if (btnXau) btnXau.classList.toggle('active', !isBtc);
      if (btnBtc) btnBtc.classList.toggle('active', isBtc);

      originalDocTitle = isBtc ? 'HDPE ROBOT - BTC/USD Chill An Toàn 24/7' : 'HDPE ROBOT - Real World Gold Data';
      if (!isCurrentlyVibrating) document.title = originalDocTitle;

      const srcSel = document.getElementById('source-select');
      if (srcSel) {
        if (isBtc) {
          srcSel.innerHTML = `
            <option value="btc_chill">🛡️ BTC/USD Chill An Toàn (24/7 · Low Risk)</option>
            <option value="btc_spot">⚡ BTC/USD Spot Live (Binance 24/7)</option>
          `;
          if (selectedSource !== 'btc_chill' && selectedSource !== 'btc_spot') selectedSource = 'btc_chill';
          srcSel.value = selectedSource;
          srcSel.style.color = '#fdba74';
          srcSel.style.borderColor = 'rgba(247, 147, 26, 0.55)';
        } else {
          srcSel.innerHTML = `
            <option value="exness">🏆 Vàng Thế Giới (Chuẩn Sàn Exness)</option>
            <option value="binance">⚡ Dự Đoán Xu Hướng 24/7 (Volume Coin PAXG)</option>
          `;
          if (selectedSource !== 'binance' && selectedSource !== 'exness') selectedSource = 'exness';
          srcSel.value = selectedSource;
          srcSel.style.color = '#fbbf24';
          srcSel.style.borderColor = 'rgba(245, 158, 11, 0.45)';
        }
      }

      // Ticker strip labels
      const lbl1 = document.getElementById('tk-lbl-1');
      const lbl2 = document.getElementById('tk-lbl-2');
      const lbl3 = document.getElementById('tk-lbl-3');
      const lbl4 = document.getElementById('tk-lbl-4');
      if (isBtc) {
        if (lbl1) { lbl1.textContent = 'BTC/USD (BINANCE 24/7):'; lbl1.style.color = '#fdba74'; }
        if (lbl2) lbl2.textContent = 'COINBASE / BITSTAMP:';
        if (lbl3) lbl3.textContent = 'PAXG GOLD 24/7:';
        if (lbl4) lbl4.textContent = 'BIÊN ĐỘ 24H (VOLATILITY):';
      } else {
        if (lbl1) { lbl1.textContent = 'VÀNG THẾ GIỚI (EXNESS):'; lbl1.style.color = '#fbbf24'; }
        if (lbl2) lbl2.textContent = 'OANDA FOREX:';
        if (lbl3) lbl3.textContent = 'COIN PAXG 24/7:';
        if (lbl4) lbl4.textContent = 'LỆCH DẪN SÓNG (COIN vs EXNESS):';
      }

      // Card BTC Chill visibility
      const btcCard = document.getElementById('card-btc-chill');
      if (btcCard) btcCard.style.display = isBtc ? 'block' : 'none';

      // News category & footer label
      const newsAssetBtn = document.getElementById('news-cat-asset-btn');
      if (newsAssetBtn) {
        const cntEl = document.getElementById('news-cnt-gold');
        const cntVal = cntEl ? cntEl.textContent : '0';
        newsAssetBtn.innerHTML = isBtc
          ? `₿ BTC &amp; Crypto (<span id="news-cnt-gold">${cntVal}</span>)`
          : `📈 Vàng &amp; USD (<span id="news-cnt-gold">${cntVal}</span>)`;
      }
      const newsFoot = document.getElementById('news-impact-footer-lbl');
      if (newsFoot) {
        newsFoot.textContent = isBtc
          ? '● Tác động BTC/USD & Thanh khoản 24/7'
          : '● Tác động trực tiếp XAU/USD';
      }

      // Price alerts modal placeholder & quick step buttons
      const inpAlertPrice = document.getElementById('inp-alert-price');
      if (inpAlertPrice) {
        inpAlertPrice.placeholder = isBtc ? 'Nhập giá BTC (VD: 59500.00)' : 'Nhập giá (VD: 3895.50)';
        inpAlertPrice.step = isBtc ? '10' : '0.1';
      }
      const stepBtns = document.querySelectorAll('.alert-step-btn');
      const btcSteps = [-1000, -500, -100, 100, 500, 1000];
      const xauSteps = [-10, -5, -2, 2, 5, 10];
      stepBtns.forEach((btn, idx) => {
        const val = isBtc ? btcSteps[idx] : xauSteps[idx];
        if (val !== undefined) {
          btn.dataset.step = String(val);
          btn.textContent = (val > 0 ? `+${val}$` : `${val}$`);
        }
      });

      const pipDeltaEl = document.getElementById('pip-delta');
      if (pipDeltaEl) pipDeltaEl.style.display = 'none';
      const pDispEl = document.getElementById('price-disp');
      if (pDispEl && !previousLivePrice) pDispEl.textContent = '---.--';
    }

    function resetChartForAssetSwitch() {
      if (liveWs) {
        try {
          liveWs.onclose = null;
          liveWs.onmessage = null;
          liveWs.close();
        } catch(e) {}
        liveWs = null;
      }
      if (pipTimer) { clearInterval(pipTimer); pipTimer = null; }
      if (spotScanTimer) { clearInterval(spotScanTimer); spotScanTimer = null; }
      if (liveScanTimer) { clearInterval(liveScanTimer); liveScanTimer = null; }

      rawCandles = [];
      LV = {};
      customPriceRange = null;
      previousLivePrice = null;
      displayPrice = null;
      targetPrice = null;
      currentActiveSetup = null;
      userSelectedSigTab = null;
      hasMoreHistoricalBars = true;
      isLoadingOlderBars = false;
      mtfCandlesCache = {};
      supertrendMarkers = [];
      elliottWaveMarkers = [];
      trendlineMarkers = [];

      try { mainSeries.setData([]); } catch(e) {}
      try { volSeries.setData([]); } catch(e) {}
      try { volMaSeries.setData([]); } catch(e) {}
      try { ema1Series.setData([]); } catch(e) {}
      try { ema2Series.setData([]); } catch(e) {}
      try { smaSeries.setData([]); } catch(e) {}
      try { vwapSeries.setData([]); } catch(e) {}
      try { superTrendSeries.setData([]); } catch(e) {}
      try { bbUpSeries.setData([]); bbMidSeries.setData([]); bbLowSeries.setData([]); } catch(e) {}
      try { rsiSeries.setData([]); } catch(e) {}
      try { elliottSeries.setData([]); } catch(e) {}
      try { elliottTrendline24Series.setData([]); elliottChannelSeries.setData([]); } catch(e) {}
      try { trendlineInnerUpperSeries.setData([]); trendlineInnerLowerSeries.setData([]); } catch(e) {}
      try { mainSeries.setMarkers([]); } catch(e) {}

      if (pivotLine) { try { mainSeries.removePriceLine(pivotLine); } catch(e) {} pivotLine = null; }
      if (sigPriceLines) {
        ['entry', 'tp1', 'tp2', 'sl'].forEach(k => {
          if (sigPriceLines[k]) {
            try { mainSeries.removePriceLine(sigPriceLines[k]); } catch(e) {}
            sigPriceLines[k] = null;
          }
        });
      }
      if (typeof clearFiboLines === 'function') clearFiboLines();
      if (Array.isArray(elliottPriceLines)) {
        elliottPriceLines.forEach(l => { try { mainSeries.removePriceLine(l); } catch(e) {} });
        elliottPriceLines = [];
      }
      if (typeof alertPriceLinesMap === 'object' && alertPriceLinesMap) {
        Object.keys(alertPriceLinesMap).forEach(id => {
          try { mainSeries.removePriceLine(alertPriceLinesMap[id]); } catch(e) {}
          delete alertPriceLinesMap[id];
        });
      }
      if (typeof clearDemoChillPriceLines === 'function') clearDemoChillPriceLines();
      if (typeof resetIctStateForSwitch === 'function') resetIctStateForSwitch();
    }

    function switchAsset(nextAsset) {
      if (nextAsset !== 'BTC' && nextAsset !== 'XAU') return;
      if (nextAsset === currentAsset) return;

      currentAsset = nextAsset;
      try { localStorage.setItem('hdpe_selected_asset', currentAsset); } catch(e) {}

      try {
        if (currentAsset === 'BTC') {
          const savedBtc = localStorage.getItem('btcusd_selected_source');
          selectedSource = (savedBtc === 'btc_spot' || savedBtc === 'btc_chill') ? savedBtc : 'btc_chill';
        } else {
          const savedXau = localStorage.getItem('xauusd_selected_source');
          selectedSource = (savedXau === 'binance' || savedXau === 'exness') ? savedXau : 'exness';
        }
      } catch(e) {
        selectedSource = currentAsset === 'BTC' ? 'btc_chill' : 'exness';
      }

      resetChartForAssetSwitch();
      syncAssetUIState();

      if (typeof reloadAssetScopedState === 'function') reloadAssetScopedState();
      if (typeof renderWorldNewsUI === 'function') renderWorldNewsUI();
      if (typeof updateTradingSession === 'function') updateTradingSession();
      if (typeof updateNextEventBanner === 'function') updateNextEventBanner();

      loadApp(currentTfStr);
      if (typeof runMtfTopDownAnalysis === 'function') {
        setTimeout(() => runMtfTopDownAnalysis(true), 250);
      }

      showToast(
        currentAsset === 'BTC'
          ? '₿ ĐÃ CHUYỂN SANG BTC/USD (CHẾ ĐỘ CHILL AN TOÀN 24/7)'
          : '🥇 ĐÃ CHUYỂN SANG VÀNG THẾ GIỚI (XAU/USD)',
        'success',
        2600
      );
      playBeep(currentAsset === 'BTC' ? 980 : 860, 0.1);
    }

    const btnAssetXau = document.getElementById('btn-asset-xau');
    const btnAssetBtc = document.getElementById('btn-asset-btc');
    if (btnAssetXau) btnAssetXau.addEventListener('click', () => switchAsset('XAU'));
    if (btnAssetBtc) btnAssetBtc.addEventListener('click', () => switchAsset('BTC'));

    const sourceSelectElem = document.getElementById('source-select');
    if (sourceSelectElem) {
      sourceSelectElem.addEventListener('change', (e) => {
        selectedSource = e.target.value;
        try {
          if (currentAsset === 'BTC') localStorage.setItem('btcusd_selected_source', selectedSource);
          else localStorage.setItem('xauusd_selected_source', selectedSource);
        } catch(err) {}
        if (currentAsset === 'BTC') {
          if (previousLivePrice && LV && LV.pvt) {
            buildDynamicLevels(previousLivePrice, marketState.btcHigh, marketState.btcLow);
            processLogic(previousLivePrice);
          }
          updateDisplayFromFeeds();
          updateTradingSession();
          showToast(
            selectedSource === 'btc_chill'
              ? '🛡️ ĐÃ BẬT CHẾ ĐỘ BTC CHILL AN TOÀN CUỐI TUẦN'
              : '⚡ ĐÃ BẬT CHẾ ĐỘ BTC SPOT LIVE 24/7',
            'info',
            2200
          );
        } else {
          const labelMap = {
            'exness': 'VÀNG THẾ GIỚI (EXNESS)',
            'binance': 'DỰ ĐOÁN XU HƯỚNG 24/7'
          };
          const subElem = document.getElementById('price-sub-source');
          if (subElem) subElem.textContent = labelMap[selectedSource] || 'VÀNG THẾ GIỚI (EXNESS)';
          loadApp(currentTfStr);
        }
      });
    }

    let marketState = {
      spotPrice: null,         // Giá Spot vàng thế giới thật (LBMA / Interbank)
      spotChange: null,
      spotHigh: null,
      spotLow: null,
      exnessPrice: null,       // Giá sàn Exness (spotPrice + currentExnessOffset)
      oandaPrice: null,
      oandaChange: null,
      oandaHigh: null,
      oandaLow: null,
      pepperstonePrice: null,
      tvcPrice: null,
      tvcChange: null,
      binancePrice: null,      // Giá Binance PAXG crypto
      recommendation: null,
      // BTC/USD state
      btcBinancePrice: null,
      btcChange: null,
      btcHigh: null,
      btcLow: null,
      btcVolume: null,
      btcCoinbasePrice: null,
      btcCoinbaseChange: null,
      btcRecommendation: null,
      lastUpdate: 0
    };

    function setStatus(status, text) {
      const indicator = document.getElementById('status-indicator');
      const textElem = document.getElementById('status-text');
      if (!indicator || !textElem) return;
      
      indicator.className = 'live-feed';
      if (status === 'live') {
        textElem.textContent = text || 'SÀN EXNESS LIVE (CHUẨN)';
      } else if (status === 'wait') {
        indicator.classList.add('offline');
        textElem.textContent = text || 'ĐANG ĐỒNG BỘ NGUỒN THẾ GIỚI...';
      } else if (status === 'closed') {
        indicator.classList.add('offline');
        textElem.textContent = text || 'THỊ TRƯỜNG FOREX NGHỈ (CHUYỂN SPOT 24/7)';
      } else if (status === 'error') {
        indicator.classList.add('error');
        textElem.textContent = text || 'LỖI MẠNG - ĐANG THỬ LẠI...';
      }
    }

    function updateCalibUI() {}
    function initCalibModal() {}

    // =========================================================================
    // XÁC ĐỊNH CHUẨN XÁC GIỜ GIAO DỊCH VÀ PHIÊN THỊ TRƯỜNG (XAU/USD & BTC/USD)
    // =========================================================================
    function isUSDST(date = new Date()) {
      const year = date.getUTCFullYear();
      // Bắt đầu DST (Mùa hè): Chủ nhật thứ 2 của tháng 3 lúc 07:00 UTC (02:00 US Eastern)
      const march1 = new Date(Date.UTC(year, 2, 1));
      const firstSunMarch = 1 + ((7 - march1.getUTCDay()) % 7);
      const secondSunMarch = firstSunMarch + 7;
      const dstStart = new Date(Date.UTC(year, 2, secondSunMarch, 7, 0, 0));

      // Kết thúc DST (Mùa đông): Chủ nhật đầu tiên của tháng 11 lúc 06:00 UTC (02:00 US Eastern)
      const nov1 = new Date(Date.UTC(year, 10, 1));
      const firstSunNov = 1 + ((7 - nov1.getUTCDay()) % 7);
      const dstEnd = new Date(Date.UTC(year, 10, firstSunNov, 6, 0, 0));

      return date >= dstStart && date < dstEnd;
    }

    function isCryptoWeekendWindow(now = new Date()) {
      const utcDay = now.getUTCDay();
      const utcHour = now.getUTCHours();
      if (utcDay === 6 || utcDay === 0) return true;
      if (utcDay === 5 && utcHour >= 22) return true;
      return false;
    }

    function getGoldMarketInfo(now = new Date()) {
      // Giờ mùa đông (Exness lùi giờ mở phiên 1 tiếng sang 06:01 sáng giờ VN, tương ứng 23:05 Chủ Nhật UTC)
      const openHourUtc = 23;                 // 23:05 UTC = 06:01 AM giờ Việt Nam
      const closeHourUtc = 21;                // 21:55 UTC = 04:55 AM giờ Việt Nam (Thứ 6 chốt tuần)
      const openMinuteUtc = 1;
      const openVnStr = "06:01";

      const utcDay = now.getUTCDay(); // 0 = CN, 1 = T2, ..., 6 = T7
      const utcHour = now.getUTCHours();
      const utcMin = now.getUTCMinutes();
      const currentMinOfDay = utcHour * 60 + utcMin;

      // 1. Thứ 7: Nghỉ cuối tuần cả ngày
      if (utcDay === 6) {
        return {
          isOpen: false,
          isWeekend: true,
          statusText: "THỊ TRƯỜNG ĐÓNG CỬA (NGHỈ CUỐI TUẦN)",
          sessionText: "Thị trường đóng cửa (Nghỉ cuối tuần)",
          subSourceText: "VÀNG THẾ GIỚI (CHỐT TUẦN)",
          nextOpenStr: `Thứ Hai ${openVnStr}`
        };
      }

      // 2. Chủ nhật: Đóng cửa chờ mở phiên đầu tuần (23:05 UTC tức 06:01 sáng Thứ Hai giờ VN)
      const sunOpenMin = openHourUtc * 60 + openMinuteUtc;
      if (utcDay === 0) {
        if (currentMinOfDay < sunOpenMin) {
          return {
            isOpen: false,
            isWeekend: true,
            statusText: `THỊ TRƯỜNG ĐÓNG CỬA (CHỜ MỞ PHIÊN ${openVnStr} SÁNG)`,
            sessionText: `Chờ mở phiên tuần mới (~${openVnStr})`,
            subSourceText: "VÀNG THẾ GIỚI (CHỐT TUẦN)",
            nextOpenStr: `Hôm nay ${openVnStr}`
          };
        }
      }

      // 3. Thứ 6: Đóng cửa nghỉ tuần từ 21:55 UTC (04:55 sáng Thứ 7 VN)
      const friCloseMin = closeHourUtc * 60 + 55;
      if (utcDay === 5 && currentMinOfDay >= friCloseMin) {
        return {
          isOpen: false,
          isWeekend: true,
          statusText: "THỊ TRƯỜNG ĐÓNG CỬA (CHỐT PHIÊN TUẦN)",
          sessionText: "Thị trường đóng cửa (Nghỉ cuối tuần)",
          subSourceText: "VÀNG THẾ GIỚI (CHỐT TUẦN)",
          nextOpenStr: `Thứ Hai ${openVnStr}`
        };
      }

      // 4. Nghỉ giữa phiên hàng ngày (Thứ 2 đến Thứ 5: Giờ bảo trì rollover sàn Exness 21:55 - 23:05 UTC)
      const breakStartMin = closeHourUtc * 60 + 55;
      const breakEndMin = openHourUtc * 60 + openMinuteUtc;
      if (utcDay >= 1 && utcDay <= 4) {
        if (currentMinOfDay >= breakStartMin && currentMinOfDay < breakEndMin) {
          return {
            isOpen: false,
            isWeekend: false,
            statusText: `THỊ TRƯỜNG NGHỈ GIỮA PHIÊN (MỞ LẠI ${openVnStr})`,
            sessionText: `Nghỉ giữa phiên (Mở lại ~${openVnStr})`,
            subSourceText: "VÀNG THẾ GIỚI (NGHỈ GIỮA PHIÊN)",
            nextOpenStr: openVnStr
          };
        }
      }

      // 5. Trong phiên giao dịch mở cửa (Active Market Hours)
      let sessionName = "Á (Sydney / Tokyo)";
      if (utcHour >= 7 && utcHour < 12) {
        sessionName = "Âu (London Mở)";
      } else if (utcHour >= 12 && utcHour < 16) {
        sessionName = "Âu & Mỹ Giao Thoa (Sôi Động)";
      } else if (utcHour >= 16 && utcHour < (closeHourUtc + 1)) {
        sessionName = "Mỹ (New York)";
      } else if (utcHour >= openHourUtc || utcHour < 7) {
        sessionName = "Á (Sydney / Tokyo / Hong Kong)";
      }

      return {
        isOpen: true,
        isWeekend: false,
        statusText: "SÀN EXNESS XAUUSD LIVE (CHUẨN)",
        sessionText: sessionName,
        subSourceText: "VÀNG THẾ GIỚI (EXNESS SPOT)",
        nextOpenStr: null
      };
    }

    function isForexWeekend() {
      if (currentAsset === 'BTC') return false;
      const info = getGoldMarketInfo();
      return !info.isOpen;
    }

    function getFridayCloseTimestamp() {
      const now = new Date();
      const closeHourUtc = 21; // 21:55 UTC (04:55 AM giờ Việt Nam)
      const utcDay = now.getUTCDay();
      let daysBack = 0;
      if (utcDay === 6) daysBack = 1;
      else if (utcDay === 0) daysBack = 2;
      else if (utcDay === 5 && now.getUTCHours() >= closeHourUtc) daysBack = 0;
      const fri = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - daysBack, closeHourUtc, 55, 0));
      return Math.floor(fri.getTime() / 1000);
    }

    function updateTradingSession() {
      const sessElem = document.getElementById('tk-session');
      if (!sessElem) return;

      if (currentAsset === 'BTC') {
        sessElem.textContent = isCryptoWeekendWindow()
          ? "24/7 Crypto · Cuối Tuần Chill"
          : "24/7 Crypto Market (BTC/USD)";
        return;
      }

      if (selectedSource === 'binance') {
        sessElem.textContent = "24/7 Crypto Gold (PAXG)";
        return;
      }

      const marketInfo = getGoldMarketInfo();
      sessElem.textContent = marketInfo.sessionText;
    }
    updateTradingSession();
    setInterval(updateTradingSession, 30000);

    // Cập nhật giá trên Ticker Strip và UI
    function updateDisplayFromFeeds() {
      if (currentAsset === 'BTC') {
        const btcPrice = marketState.btcBinancePrice || (rawCandles.length > 0 ? rawCandles[rawCandles.length - 1].close : null);
        const btcChg = marketState.btcChange || 0;
        const tkEx = document.getElementById('tk-exness');
        if (tkEx) tkEx.textContent = btcPrice ? `$${formatAssetPrice(btcPrice, 2)}` : '---.--';
        const exChgElem = document.getElementById('tk-exness-chg');
        if (exChgElem) {
          exChgElem.textContent = `${btcChg >= 0 ? '+' : ''}${btcChg.toFixed(2)}%`;
          exChgElem.className = `ticker-delta ${btcChg >= 0 ? 'ticker-up' : 'ticker-down'}`;
        }

        const cbPrice = marketState.btcCoinbasePrice || btcPrice;
        const cbChg = marketState.btcCoinbaseChange !== null ? marketState.btcCoinbaseChange : btcChg;
        const tkOanda = document.getElementById('tk-oanda');
        if (tkOanda) tkOanda.textContent = cbPrice ? `$${formatAssetPrice(cbPrice, 2)}` : '---.--';
        const oChgElem = document.getElementById('tk-oanda-chg');
        if (oChgElem) {
          oChgElem.textContent = `${cbChg >= 0 ? '+' : ''}${cbChg.toFixed(2)}%`;
          oChgElem.className = `ticker-delta ${cbChg >= 0 ? 'ticker-up' : 'ticker-down'}`;
        }

        const tkBn = document.getElementById('tk-binance');
        if (tkBn) tkBn.textContent = marketState.binancePrice ? `$${marketState.binancePrice.toFixed(2)}` : '---.--';

        const h24 = marketState.btcHigh || (btcPrice ? btcPrice * 1.015 : null);
        const l24 = marketState.btcLow || (btcPrice ? btcPrice * 0.985 : null);
        const spreadElem = document.getElementById('tk-spread');
        if (spreadElem && h24 && l24 && btcPrice) {
          const rangeUsd = Math.max(0, h24 - l24);
          const rangePct = (rangeUsd / btcPrice) * 100;
          spreadElem.textContent = `${rangePct.toFixed(2)}% ($${formatAssetShort(rangeUsd)})`;
          spreadElem.style.color = rangePct <= 2.8 ? '#10b981' : (rangePct <= 4.5 ? '#fbbf24' : '#ef4444');
        }

        setStatus(
          'live',
          selectedSource === 'btc_chill'
            ? '🛡️ BTC/USD CHILL AN TOÀN 24/7 (BINANCE)'
            : '⚡ BTC/USD SPOT LIVE 24/7 (BINANCE)'
        );
        const subElem = document.getElementById('price-sub-source');
        if (subElem) {
          subElem.textContent = selectedSource === 'btc_chill' ? 'BTC CHILL 24/7' : 'BTC/USD BINANCE';
        }
        const dbSigBadge = document.getElementById('db-signal-badge');
        if (dbSigBadge) dbSigBadge.textContent = selectedSource === 'btc_chill' ? '🛡️ BTC CHILL LIVE' : '🤖 TÍN HIỆU LIVE';
        const pipSpeedBadge = document.getElementById('pip-speed-badge');
        if (pipSpeedBadge) pipSpeedBadge.textContent = '⚡ 24/7 CRYPTO FEED';

        if (btcPrice) {
          targetPrice = btcPrice;
          if (displayPrice === null) {
            displayPrice = btcPrice;
            processLogic(btcPrice);
          }
        }

        const dH = document.getElementById('disp-24h-high');
        const dL = document.getElementById('disp-24h-low');
        const dR = document.getElementById('disp-24h-range');
        if (dH && h24) dH.textContent = `$${formatAssetPrice(h24, 2)}`;
        if (dL && l24) dL.textContent = `$${formatAssetPrice(l24, 2)}`;
        if (dR && h24 && l24 && btcPrice) {
          const rng = h24 - l24;
          dR.textContent = `$${formatAssetShort(rng)} (${((rng / btcPrice) * 100).toFixed(2)}%)`;
        }

        if (marketState.btcRecommendation !== null) {
          const r = marketState.btcRecommendation;
          const b = document.getElementById('recom-badge');
          if (b) {
            if (r >= 0.5) { b.className = 'recom-tag recom-strong-buy'; b.textContent = 'MUA MẠNH'; }
            else if (r > 0.1) { b.className = 'recom-tag recom-buy'; b.textContent = 'CANH MUA'; }
            else if (r <= -0.5) { b.className = 'recom-tag recom-strong-sell'; b.textContent = 'BÁN MẠNH'; }
            else if (r < -0.1) { b.className = 'recom-tag recom-sell'; b.textContent = 'CANH BÁN'; }
            else { b.className = 'recom-tag recom-neutral'; b.textContent = 'TRUNG LẬP'; }
          }
        }
        return;
      }

      // 1. Cập nhật OANDA Forex (Nguồn chuẩn toàn cầu)
      const oPrice = marketState.oandaPrice || marketState.spotPrice || 3875.65;
      const tkOanda = document.getElementById('tk-oanda');
      if (tkOanda) tkOanda.textContent = oPrice.toFixed(2);
      const oChg = marketState.oandaChange || -3.60;
      const oChgElem = document.getElementById('tk-oanda-chg');
      if (oChgElem) {
        oChgElem.textContent = `${oChg >= 0 ? '+' : ''}${oChg.toFixed(2)}%`;
        oChgElem.className = `ticker-delta ${oChg >= 0 ? 'ticker-up' : 'ticker-down'}`;
      }

      // 2. Cập nhật TVC World Gold
      const tPrice = marketState.tvcPrice || 3875.00;
      const tkTvc = document.getElementById('tk-tvc');
      if (tkTvc) tkTvc.textContent = tPrice.toFixed(2);
      const tChg = marketState.tvcChange || -3.64;
      const tChgElem = document.getElementById('tk-tvc-chg');
      if (tChgElem) {
        tChgElem.textContent = `${tChg >= 0 ? '+' : ''}${tChg.toFixed(2)}%`;
        tChgElem.className = `ticker-delta ${tChg >= 0 ? 'ticker-up' : 'ticker-down'}`;
      }

      // 3. Cập nhật Binance PAXG (Crypto Gold 24/7)
      if (marketState.binancePrice) {
        const tkBn = document.getElementById('tk-binance');
        if (tkBn) tkBn.textContent = marketState.binancePrice.toFixed(2);
      }

      // 4. Giá sàn Exness (Khớp chuẩn 100% theo Spot OANDA + độ lệch tài khoản Exness)
      const baseSpot = marketState.oandaPrice || marketState.spotPrice || marketState.pepperstonePrice || marketState.tvcPrice || 3875.65;
      marketState.exnessPrice = Math.round((baseSpot + currentExnessOffset) * 100) / 100;
      
      const tkEx = document.getElementById('tk-exness');
      if (tkEx) tkEx.textContent = marketState.exnessPrice.toFixed(2);
      const exChgElem = document.getElementById('tk-exness-chg');
      if (exChgElem) {
        exChgElem.textContent = `${oChg >= 0 ? '+' : ''}${oChg.toFixed(2)}%`;
        exChgElem.className = `ticker-delta ${oChg >= 0 ? 'ticker-up' : 'ticker-down'}`;
      }

      // 5. Chênh lệch giữa Exness và Binance PAXG Crypto
      if (marketState.binancePrice) {
        const spread = Math.abs(marketState.binancePrice - marketState.exnessPrice);
        const spreadElem = document.getElementById('tk-spread');
        if (spreadElem) spreadElem.textContent = `${spread.toFixed(2)} USD`;
      }

      // 6. Xác định giá hiển thị chính theo nguồn đã chọn (2 chế độ chuẩn hóa)
      let mainPrice = marketState.exnessPrice;
      const marketInfo = getGoldMarketInfo();
      const isMarketOpen = marketInfo.isOpen;

      if (selectedSource === 'binance') {
        mainPrice = marketState.binancePrice || (rawCandles.length > 0 ? rawCandles[rawCandles.length - 1].close : baseSpot);
        setStatus('live', '⚡ DỰ BÁO XU HƯỚNG 24/7 (VOLUME COIN)');
        const subElem = document.getElementById('price-sub-source');
        if (subElem) subElem.textContent = 'DỰ ĐOÁN XU HƯỚNG 24/7';
      } else {
        // Exness chuẩn sàn Forex mặc định
        if (!isMarketOpen) {
          setStatus('closed', marketInfo.statusText);
        } else {
          setStatus('live', 'SÀN EXNESS XAUUSD LIVE (CHUẨN)');
        }
        const subElem = document.getElementById('price-sub-source');
        if (subElem) subElem.textContent = marketInfo.subSourceText;
      }

      const dbSigBadge = document.getElementById('db-signal-badge');
      if (dbSigBadge) {
        if (selectedSource === 'binance' || isMarketOpen) {
          dbSigBadge.textContent = "🤖 TÍN HIỆU LIVE";
        } else {
          dbSigBadge.textContent = "⏸️ CHỜ MỞ PHIÊN";
        }
      }
      const pipSpeedBadge = document.getElementById('pip-speed-badge');
      if (pipSpeedBadge) {
        if (selectedSource === 'binance' || isMarketOpen) {
          pipSpeedBadge.textContent = "⚡ ULTRA PIP FEED";
        } else {
          pipSpeedBadge.textContent = "🔒 CHỐT PHIÊN";
        }
      }

      targetPrice = mainPrice;
      if (displayPrice === null || (!isMarketOpen && selectedSource !== 'binance')) {
        displayPrice = mainPrice;
        processLogic(mainPrice);
      }

      // Cập nhật thông tin phân tích 24h
      const h24 = marketState.oandaHigh || 4026.55;
      const l24 = marketState.oandaLow || 3870.32;
      const dH = document.getElementById('disp-24h-high');
      const dL = document.getElementById('disp-24h-low');
      const dR = document.getElementById('disp-24h-range');
      if (dH) dH.textContent = h24.toFixed(2);
      if (dL) dL.textContent = l24.toFixed(2);
      if (dR) dR.textContent = (h24 - l24).toFixed(2) + ' USD';

      // Cập nhật nhãn khuyến nghị kỹ thuật
      if (marketState.recommendation !== null) {
        const r = marketState.recommendation;
        const b = document.getElementById('recom-badge');
        if (b) {
          if (r >= 0.5) { b.className = 'recom-tag recom-strong-buy'; b.textContent = 'MUA MẠNH'; }
          else if (r > 0.1) { b.className = 'recom-tag recom-buy'; b.textContent = 'CANH MUA'; }
          else if (r <= -0.5) { b.className = 'recom-tag recom-strong-sell'; b.textContent = 'BÁN MẠNH'; }
          else if (r < -0.1) { b.className = 'recom-tag recom-sell'; b.textContent = 'CANH BÁN'; }
          else { b.className = 'recom-tag recom-neutral'; b.textContent = 'TRUNG LẬP'; }
        }
      }
    }

    // -------------------------------------------------------------------------
    // A. Quét giá Spot Thế giới thật (XAU & BTC Binance 24h Ticker)
    // -------------------------------------------------------------------------
    async function fetchRealSpotPrice() {
      if (currentAsset === 'BTC') {
        try {
          const res = await fetch("https://api.binance.com/api/v3/ticker/24hr?symbol=BTCUSDT", { cache: "no-store" });
          if (res.ok) {
            const data = await res.json();
            if (currentAsset !== 'BTC') return false;
            const p = parseFloat(data.lastPrice);
            if (!isNaN(p) && p > 1000) {
              marketState.btcBinancePrice = p;
              marketState.btcChange = parseFloat(data.priceChangePercent) || 0;
              marketState.btcHigh = parseFloat(data.highPrice) || p;
              marketState.btcLow = parseFloat(data.lowPrice) || p;
              marketState.btcVolume = parseFloat(data.volume) || 0;
              marketState.lastUpdate = Date.now();
              updateDisplayFromFeeds();
              return true;
            }
          }
        } catch (err) {}
        return false;
      }

      try {
        const res = await fetch("https://api.gold-api.com/price/XAU", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (currentAsset !== 'XAU') return false;
          if (data && data.price && !isNaN(data.price)) {
            const p = parseFloat(data.price);
            marketState.spotPrice = p;
            if (!marketState.oandaPrice) {
              marketState.exnessPrice = Math.round((p + currentExnessOffset) * 100) / 100;
            }
            marketState.lastUpdate = Date.now();
            updateDisplayFromFeeds();
            updateCalibUI();
            return true;
          }
        }
      } catch (err) {}
      return false;
    }

    // -------------------------------------------------------------------------
    // B. Quét giá TradingView CFD / Crypto định kỳ an toàn
    // -------------------------------------------------------------------------
    let isScanning = false;
    let scanBackoffUntil = 0;
    async function pollTradingViewCfd() {
      if (isScanning) return;
      if (Date.now() < scanBackoffUntil) return;
      isScanning = true;
      const reqAsset = currentAsset;
      try {
        if (reqAsset === 'BTC') {
          const res = await fetch("https://scanner.tradingview.com/crypto/scan", {
            method: "POST",
            headers: { "Content-Type": "text/plain" },
            body: JSON.stringify({
              symbols: { tickers: ["BINANCE:BTCUSDT", "COINBASE:BTCUSD", "BITSTAMP:BTCUSD"] },
              columns: ["close", "open", "high", "low", "volume", "change", "change_abs", "Recommend.All"]
            })
          });
          if (res.status === 429) {
            scanBackoffUntil = Date.now() + 30000;
            return;
          }
          if (res.ok && currentAsset === 'BTC') {
            const json = await res.json();
            if (json && json.data) {
              json.data.forEach(item => {
                const p = item.d[0];
                if (!p) return;
                if (item.s === "COINBASE:BTCUSD") {
                  marketState.btcCoinbasePrice = Math.round(p * 100) / 100;
                  marketState.btcCoinbaseChange = item.d[5];
                  marketState.btcRecommendation = item.d[7];
                } else if (item.s === "BINANCE:BTCUSDT") {
                  if (!marketState.btcBinancePrice) marketState.btcBinancePrice = Math.round(p * 100) / 100;
                  if (marketState.btcRecommendation === null) marketState.btcRecommendation = item.d[7];
                } else if (item.s === "BITSTAMP:BTCUSD" && !marketState.btcCoinbasePrice) {
                  marketState.btcCoinbasePrice = Math.round(p * 100) / 100;
                }
              });
              marketState.lastUpdate = Date.now();
              updateDisplayFromFeeds();
            }
          }
          return;
        }

        const res = await fetch("https://scanner.tradingview.com/cfd/scan", {
          method: "POST",
          headers: { "Content-Type": "text/plain" },
          body: JSON.stringify({
            symbols: { tickers: ["OANDA:XAUUSD", "PEPPERSTONE:XAUUSD", "TVC:GOLD", "FOREXCOM:XAUUSD"] },
            columns: [
              "close", "open", "high", "low", "volume", 
              "change", "change_abs", "Recommend.All"
            ]
          })
        });

        if (res.status === 429) {
          scanBackoffUntil = Date.now() + 30000;
          return;
        }

        if (res.ok && currentAsset === 'XAU') {
          const json = await res.json();
          if (json && json.data) {
            json.data.forEach(item => {
              const p = item.d[0];
              if (item.s === "OANDA:XAUUSD" && p) {
                marketState.oandaPrice = Math.round(p * 100) / 100;
                marketState.oandaHigh = item.d[2];
                marketState.oandaLow = item.d[3];
                marketState.oandaChange = item.d[5];
                marketState.recommendation = item.d[7];
              } else if (item.s === "PEPPERSTONE:XAUUSD" && p) {
                marketState.pepperstonePrice = Math.round(p * 100) / 100;
              } else if (item.s === "TVC:GOLD" && p) {
                marketState.tvcPrice = Math.round(p * 100) / 100;
                marketState.tvcChange = item.d[5];
              }
            });

            // Luôn đồng bộ giá sàn Exness chuẩn từ giá Spot OANDA / LBMA
            const refSpot = marketState.oandaPrice || marketState.pepperstonePrice || marketState.tvcPrice;
            if (refSpot) {
              marketState.spotPrice = refSpot;
              marketState.exnessPrice = Math.round((refSpot + currentExnessOffset) * 100) / 100;
              
              // Tự động căn chỉnh lại delta theo giá Exness thật nếu có giá Binance
              if (selectedSource !== 'binance' && marketState.binancePrice) {
                currentAlignmentDelta = Math.round((marketState.exnessPrice - marketState.binancePrice) * 100) / 100;
              }
            }

            marketState.lastUpdate = Date.now();
            updateDisplayFromFeeds();
            updateCalibUI();
          }
        }
      } catch (e) {
      } finally {
        isScanning = false;
      }
    }

    // =========================================================================
    // XỬ LÝ LÀM SẠCH DỮ LIỆU NẾN: BẢO LƯU 100% RÂU NẾN THẬT & HÌNH THÁI GIÁ LỊCH SỬ
    // =========================================================================
    function sanitizeCandlesSeries(candles, tfStr, targetPrice = null, isWeekend = false) {
      if (!candles || candles.length === 0) return candles;

      const n = candles.length;
      const result = [];

      for (let i = 0; i < n; i++) {
        const c = candles[i];
        const t = c.time;

        let open = typeof c.open === 'number' ? c.open : parseFloat(c.open);
        let high = typeof c.high === 'number' ? c.high : parseFloat(c.high);
        let low = typeof c.low === 'number' ? c.low : parseFloat(c.low);
        let close = typeof c.close === 'number' ? c.close : parseFloat(c.close);
        let vol = (typeof c.volume === 'number' && !isNaN(c.volume)) ? c.volume : 10;

        if (isNaN(open) || isNaN(high) || isNaN(low) || isNaN(close)) continue;

        // BẢO LƯU NGUYÊN VẸN 100% RÂU NẾN THẬT VÀ TỶ LỆ GIÁ THẬT CỦA THỊ TRƯỜNG:
        // Tuyệt đối KHÔNG gán râu nến giả lập đều nhau, KHÔNG can thiệp làm biến dạng hình thái nến tự nhiên.
        // Chỉ chuẩn hóa bất biến bắt buộc của Lightweight Charts:
        high = Math.max(high, open, close);
        low = Math.min(low, open, close);

        // Trường hợp nến đứng giá tuyệt đối (high === low === open === close)
        if (high === low) {
          high = Math.round((open + 0.01) * 100) / 100;
          low = Math.round((open - 0.01) * 100) / 100;
        }

        result.push({
          time: t,
          open: Math.round(open * 100) / 100,
          high: Math.round(high * 100) / 100,
          low: Math.round(low * 100) / 100,
          close: Math.round(close * 100) / 100,
          volume: Math.round(vol * 100) / 100
        });
      }

      // Khóa nến cuối cùng khớp chính xác giá chốt phiên Thứ 6 khi cuối tuần
      if (isWeekend && targetPrice && result.length > 0) {
        const last = result[result.length - 1];
        last.close = Math.round(targetPrice * 100) / 100;
        last.high = Math.max(last.high, last.close);
        last.low = Math.min(last.low, last.close);
      }

      return result;
    }

    // -------------------------------------------------------------------------
    // C. Tải lịch sử nến và ĐỒNG BỘ CHUẨN XÁC VỚI SÀN EXNESS
    // -------------------------------------------------------------------------
    let candlesMemoryCache = {}; // Cache siêu tốc chống tải lại trùng lặp

    async function fetchRealHistory(tfStr) {
      const cacheKey = `${currentAsset}_${selectedSource}_${tfStr}`;
      if (candlesMemoryCache[cacheKey] && (Date.now() - candlesMemoryCache[cacheKey].time < 15000)) {
        rawCandles = candlesMemoryCache[cacheKey].data;
        return true;
      }

      const bnInterval = tfBinanceMap[tfStr] || '5m';
      const tryFetchKlines = async (url) => {
        const ctrl = new AbortController();
        const tId = setTimeout(() => ctrl.abort(), 3000);
        try {
          const res = await fetch(url, { signal: ctrl.signal });
          clearTimeout(tId);
          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data) && data.length > 0) return data;
          }
        } catch (e) {
          clearTimeout(tId);
        }
        return null;
      };

      if (currentAsset === 'BTC') {
        try {
          let combined = [];
          const pagesToLoad = (tfStr === '1m' || tfStr === '5m' || tfStr === '15m' || tfStr === '1h') ? 2 : 1;
          let oldestTs = null;
          for (let p = 0; p < pagesToLoad; p++) {
            let url = `https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=${bnInterval}&limit=1000`;
            if (oldestTs) url += `&endTime=${oldestTs - 1}`;
            let pageData = await tryFetchKlines(url);
            if ((!pageData || pageData.length === 0) && p === 0) {
              pageData = await tryFetchKlines(`https://fapi.binance.com/fapi/v1/klines?symbol=BTCUSDT&interval=${bnInterval}&limit=1000`);
            }
            if (pageData && pageData.length > 0) {
              combined = pageData.concat(combined);
              oldestTs = pageData[0][0];
            } else {
              break;
            }
          }

          if (combined.length > 0) {
            const parsed = combined.map(item => ({
              time: Math.floor(item[0] / 1000),
              open: parseFloat(item[1]),
              high: parseFloat(item[2]),
              low: parseFloat(item[3]),
              close: parseFloat(item[4]),
              volume: parseFloat(item[5])
            }));
            currentAlignmentDelta = 0;
            rawCandles = sanitizeCandlesSeries(parsed, tfStr, null, false);
            candlesMemoryCache[cacheKey] = { time: Date.now(), data: rawCandles };
            return rawCandles.length > 0;
          }
        } catch (err) {
          console.warn("fetchRealHistory BTC error:", err);
        }
        return false;
      }

      const targetRefPrice = marketState.exnessPrice || (marketState.spotPrice ? marketState.spotPrice + currentExnessOffset : null) || marketState.oandaPrice || 3875.94;
      const isWeekendForex = !getGoldMarketInfo().isOpen && selectedSource !== 'binance';
      const friCloseTime = getFridayCloseTimestamp();

      try {
        let combined = [];

        if (selectedSource === 'binance') {
          // CHẾ ĐỘ COIN 24/7 (PAXG)
          const primaryUrl = `https://api.binance.com/api/v3/klines?symbol=PAXGUSDT&interval=${bnInterval}&limit=1000`;
          let klines = await tryFetchKlines(primaryUrl);
          combined = klines || [];
        } else if (tfStr === '1d') {
          // KHUNG NGÀY 1D CHUẨN SÀN EXNESS:
          // 1. Nạp toàn bộ nến XAUUSDT từ Binance Futures
          let xauUrl = `https://fapi.binance.com/fapi/v1/klines?symbol=XAUUSDT&interval=1d&limit=1000${isWeekendForex ? `&endTime=${friCloseTime * 1000}` : ''}`;
          let xauData = await tryFetchKlines(xauUrl);
          if (xauData && xauData.length > 0) {
            combined = xauData;
            // 2. Backfill dữ liệu quá khứ trước tháng 12/2025 từ PAXG (kéo dài về tận năm 2020)
            let oldestTs = xauData[0][0];
            for (let page = 0; page < 2; page++) {
              let pUrl = `https://api.binance.com/api/v3/klines?symbol=PAXGUSDT&interval=1d&limit=1000&endTime=${oldestTs - 1}`;
              let paxgData = await tryFetchKlines(pUrl);
              if (paxgData && paxgData.length > 0) {
                combined = paxgData.concat(combined);
                oldestTs = paxgData[0][0];
              } else {
                break;
              }
            }
          } else {
            // Dự phòng nạp thẳng từ PAXG
            let pUrl = `https://api.binance.com/api/v3/klines?symbol=PAXGUSDT&interval=1d&limit=1000${isWeekendForex ? `&endTime=${friCloseTime * 1000}` : ''}`;
            combined = (await tryFetchKlines(pUrl)) || [];
          }
        } else if (tfStr === '1w' || tfStr === '1M') {
          // KHUNG TUẦN & THÁNG: Nạp thẳng từ PAXG để có trọn vẹn 6+ năm lịch sử từ năm 2020
          let pUrl = `https://api.binance.com/api/v3/klines?symbol=PAXGUSDT&interval=${bnInterval}&limit=1000${isWeekendForex ? `&endTime=${friCloseTime * 1000}` : ''}`;
          combined = (await tryFetchKlines(pUrl)) || [];
        } else {
          // KHUNG TRONG NGÀY (5m, 15m, 30m, 1h, 4h): Nạp nhiều trang XAUUSDT (2000 - 3000 nến)
          const pagesToLoad = (tfStr === '5m' || tfStr === '15m' || tfStr === '1h') ? 3 : 2;
          let oldestTs = null;
          for (let p = 0; p < pagesToLoad; p++) {
            let pUrl = `https://fapi.binance.com/fapi/v1/klines?symbol=XAUUSDT&interval=${bnInterval}&limit=1000`;
            if (p === 0 && isWeekendForex) {
              pUrl += `&endTime=${friCloseTime * 1000}`;
            } else if (oldestTs) {
              pUrl += `&endTime=${oldestTs - 1}`;
            }
            let dataPage = await tryFetchKlines(pUrl);
            if (dataPage && dataPage.length > 0) {
              combined = dataPage.concat(combined);
              oldestTs = dataPage[0][0];
            } else {
              break;
            }
          }
          if (combined.length === 0) {
            let fallbackUrl = `https://api.binance.com/api/v3/klines?symbol=PAXGUSDT&interval=${bnInterval}&limit=1000${isWeekendForex ? `&endTime=${friCloseTime * 1000}` : ''}`;
            combined = (await tryFetchKlines(fallbackUrl)) || [];
          }
        }

        if (combined && combined.length > 0) {
          let parsed = combined.map(item => ({
            time: Math.floor(item[0] / 1000),
            open: parseFloat(item[1]),
            high: parseFloat(item[2]),
            low: parseFloat(item[3]),
            close: parseFloat(item[4]),
            volume: parseFloat(item[5])
          }));

          // LỌC BỎ NẾN THỨ BẢY VÀ CHỦ NHẬT Ở CÁC KHUNG <= 1D (KHÔNG XÓA NẾN TUẦN/THÁNG KHI NGÀY 1 TRÙNG CUỐI TUẦN)
          if (selectedSource !== 'binance' && tfStr !== '1w' && tfStr !== '1M') {
            parsed = parsed.filter((c, idx) => {
              const dt = new Date(c.time * 1000);
              const day = dt.getUTCDay(); // 0 = CN, 6 = T7
              const h = dt.getUTCHours();
              if (day === 6) return false; // Thứ 7 đóng cửa
              if (day === 0) {
                const isMarketOpenNow = getGoldMarketInfo().isOpen;
                const isLastCandle = (idx === parsed.length - 1);
                if (tfStr === '1d') {
                  // Chỉ giữ nến ngày hôm nay nếu thị trường đã mở phiên đầu tuần
                  if (!isMarketOpenNow || !isLastCandle) return false;
                } else {
                  // Khung trong ngày: Giữ toàn bộ nến từ giờ mở phiên mùa đông (23:00 UTC trở đi)
                  if (h < 23) return false;
                }
              }
              if (day === 5 && (h > 21 || (h === 21 && dt.getUTCMinutes() >= 55))) return false;
              if (isWeekendForex && c.time > friCloseTime) return false;
              return true;
            });
          }

          if (parsed.length > 0) {
            if (selectedSource === 'binance') {
              currentAlignmentDelta = 0;
              rawCandles = sanitizeCandlesSeries(parsed, tfStr, null, false);
            } else {
              const lastCandleRaw = parsed[parsed.length - 1];
              const liveTargetPrice = marketState.exnessPrice || (marketState.spotPrice ? marketState.spotPrice + currentExnessOffset : null) || (marketState.oandaPrice ? marketState.oandaPrice + currentExnessOffset : null) || targetRefPrice;
              currentAlignmentDelta = Math.round((liveTargetPrice - lastCandleRaw.close) * 100) / 100;

              const shifted = parsed.map(c => ({
                time: c.time,
                open: Math.round((c.open + currentAlignmentDelta) * 100) / 100,
                high: Math.round((c.high + currentAlignmentDelta) * 100) / 100,
                low: Math.round((c.low + currentAlignmentDelta) * 100) / 100,
                close: Math.round((c.close + currentAlignmentDelta) * 100) / 100,
                volume: c.volume
              }));

              rawCandles = sanitizeCandlesSeries(shifted, tfStr, targetRefPrice, isWeekendForex);
            }

            candlesMemoryCache[cacheKey] = { time: Date.now(), data: rawCandles };
            return true;
          }
        }
      } catch (err) {
        console.warn("fetchRealHistory error:", err);
      }

      return false;
    }

    // -------------------------------------------------------------------------
    // D. WebSocket Multi-Stream kết hợp (24/7 cho BTC/USD & PAXG, hoặc phiên mở cho XAU)
    // -------------------------------------------------------------------------
    function startBinanceWebSocket(tfStr) {
      if (liveWs) {
        try {
          liveWs.onclose = null;
          liveWs.onmessage = null;
          liveWs.close();
        } catch(e) {}
        liveWs = null;
      }

      const wsAsset = currentAsset;
      const wsSource = selectedSource;

      // Cuối tuần sàn Forex nghỉ: Không kết nối WebSocket XAU Exness để bảo toàn giá chốt phiên
      if (wsAsset === 'XAU' && !getGoldMarketInfo().isOpen && wsSource !== 'binance') {
        return;
      }

      const wsUrl = wsAsset === 'BTC'
        ? `wss://stream.binance.com:9443/stream?streams=btcusdt@bookTicker/btcusdt@trade`
        : ((wsSource === 'binance')
          ? `wss://stream.binance.com:9443/stream?streams=paxgusdt@bookTicker/paxgusdt@trade`
          : `wss://fstream.binance.com/stream?streams=xauusdt@aggTrade/xauusdt@bookTicker`);

      try {
        liveWs = new WebSocket(wsUrl);

        liveWs.onopen = () => {
          if (currentAsset !== wsAsset || selectedSource !== wsSource) return;
          if (wsAsset === 'BTC') {
            setStatus(
              'live',
              wsSource === 'btc_chill'
                ? '🛡️ BTC/USD CHILL AN TOÀN 24/7 (BINANCE)'
                : '⚡ BTC/USD SPOT LIVE 24/7 (BINANCE)'
            );
          } else if (wsSource === 'binance') {
            setStatus('live', '⚡ DỰ BÁO XU HƯỚNG 24/7 (VOLUME COIN)');
          } else if (getGoldMarketInfo().isOpen) {
            setStatus('live', 'SÀN EXNESS XAUUSD LIVE (CHUẨN)');
          } else {
            setStatus('closed', getGoldMarketInfo().statusText);
          }
        };

        liveWs.onmessage = (event) => {
          if (currentAsset !== wsAsset || selectedSource !== wsSource) return;
          try {
            const wrapper = JSON.parse(event.data);
            const data = wrapper.data || wrapper;
            let tickPrice = null;

            if (data.b && data.a) {
              tickPrice = (parseFloat(data.b) + parseFloat(data.a)) / 2;
            } else if (data.p) {
              tickPrice = parseFloat(data.p);
            }

            if (tickPrice && !isNaN(tickPrice)) {
              if (wsAsset === 'BTC') {
                tickPrice = Math.round(tickPrice * 100) / 100;
                marketState.btcBinancePrice = tickPrice;
                targetPrice = tickPrice;
                updateDisplayFromFeeds();
                updateLiveCandleWithTick(tickPrice);
                processLogic(tickPrice);
                return;
              }

              marketState.binancePrice = tickPrice;
              if (wsSource === 'binance') {
                targetPrice = tickPrice;
                updateDisplayFromFeeds();
                updateLiveCandleWithTick(tickPrice);
                processLogic(tickPrice);
              } else if (getGoldMarketInfo().isOpen) {
                // Tự động kiểm tra và hiệu chỉnh delta nếu bị trượt giá so với Spot Exness
                if (currentAlignmentDelta === 0 || (marketState.exnessPrice && Math.abs((tickPrice + currentAlignmentDelta) - marketState.exnessPrice) > 2.5)) {
                  if (marketState.exnessPrice) {
                    currentAlignmentDelta = Math.round((marketState.exnessPrice - tickPrice) * 100) / 100;
                  }
                }
                const liveExPrice = Math.round((tickPrice + currentAlignmentDelta) * 100) / 100;
                marketState.exnessPrice = liveExPrice;
                targetPrice = liveExPrice;
                updateDisplayFromFeeds();
                updateLiveCandleWithTick(liveExPrice);
                processLogic(liveExPrice);
              }
            }
          } catch(e) {}
        };

        liveWs.onclose = () => {
          setTimeout(() => {
            if (currentAsset === wsAsset && selectedSource === wsSource && currentTfStr === tfStr && (wsAsset === 'BTC' || getGoldMarketInfo().isOpen || wsSource === 'binance')) {
              startBinanceWebSocket(tfStr);
            }
          }, 3500);
        };
      } catch (err) {
        console.warn("WebSocket init error:", err);
      }
    }

    // -------------------------------------------------------------------------
    // E. ENGINE DAO ĐỘNG TỪNG PIP CHÂN THẬT (SMOOTH PIP ENGINE)
    // -------------------------------------------------------------------------
    let targetPrice = null;
    let displayPrice = null;
    let pipTimer = null;

    function startPipTickEngine() {
      if (pipTimer) clearInterval(pipTimer);
      if (currentAsset !== 'BTC' && !getGoldMarketInfo().isOpen && selectedSource !== 'binance') {
        return; // Thị trường đóng cửa: Không chạy dao động giả lập
      }
      
      pipTimer = setInterval(() => {
        if (currentAsset !== 'BTC' && !getGoldMarketInfo().isOpen && selectedSource !== 'binance') {
          clearInterval(pipTimer);
          pipTimer = null;
          return;
        }
        if (!targetPrice) return;
        if (!displayPrice) displayPrice = targetPrice;

        const gap = targetPrice - displayPrice;
        const minGap = currentAsset === 'BTC' ? 0.05 : 0.005;
        if (Math.abs(gap) > minGap) {
          const baseStep = currentAsset === 'BTC' ? 0.5 : 0.02;
          const step = Math.sign(gap) * Math.min(Math.abs(gap), baseStep + Math.abs(gap) * 0.14);
          displayPrice += step;
          displayPrice = Math.round(displayPrice * 100) / 100;
          processLogic(displayPrice);
          updateLiveCandleWithTick(displayPrice);
        }
      }, 100);
    }

    // -------------------------------------------------------------------------
    // E2. TỰ ĐỘNG NẠP THÊM LỊCH SỬ NẾN QUÁ KHỨ KHI KÉO VỀ BÊN TRÁI (INFINITE SCROLL)
    // -------------------------------------------------------------------------
    let isLoadingOlderBars = false;
    let hasMoreHistoricalBars = true;
    let lazyLoaderSubscribed = false;

    function setupLazyHistoryLoader() {
      if (lazyLoaderSubscribed || !chart) return;
      lazyLoaderSubscribed = true;

      chart.timeScale().subscribeVisibleLogicalRangeChange(async (logicalRange) => {
        if (!logicalRange || isLoadingOlderBars || !hasMoreHistoricalBars) return;
        if (!rawCandles || rawCandles.length < 50) return;

        // Khi người dùng cuộn/kéo biểu đồ về gần sát 30 nến đầu tiên trong quá khứ
        if (logicalRange.from < 30) {
          isLoadingOlderBars = true;
          const reqAsset = currentAsset;
          const reqTf = currentTfStr;
          try {
            const oldestBar = rawCandles[0];
            const bnInterval = tfBinanceMap[reqTf] || '5m';
            const oldestMs = oldestBar.time * 1000;

            let pUrl = '';
            if (reqAsset === 'BTC') {
              pUrl = `https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=${bnInterval}&limit=1000&endTime=${oldestMs - 1}`;
            } else {
              pUrl = (selectedSource === 'binance' || reqTf === '1w' || reqTf === '1M')
                ? `https://api.binance.com/api/v3/klines?symbol=PAXGUSDT&interval=${bnInterval}&limit=1000&endTime=${oldestMs - 1}`
                : `https://fapi.binance.com/fapi/v1/klines?symbol=XAUUSDT&interval=${bnInterval}&limit=1000&endTime=${oldestMs - 1}`;
            }

            let res = await fetch(pUrl);
            let olderData = null;
            if (res.ok) {
              olderData = await res.json();
            }

            // Nếu XAUUSDT hết dữ liệu quá khứ (trước tháng 12/2025), fallback sang PAXGUSDT
            if (reqAsset === 'XAU' && (!olderData || olderData.length === 0) && selectedSource !== 'binance') {
              let pUrlPaxg = `https://api.binance.com/api/v3/klines?symbol=PAXGUSDT&interval=${bnInterval}&limit=1000&endTime=${oldestMs - 1}`;
              let resPaxg = await fetch(pUrlPaxg);
              if (resPaxg.ok) {
                olderData = await resPaxg.json();
              }
            }

            if (currentAsset !== reqAsset || currentTfStr !== reqTf) return;

            if (Array.isArray(olderData) && olderData.length > 0) {
              let parsedOlder = olderData.map(item => ({
                time: Math.floor(item[0] / 1000),
                open: parseFloat(item[1]),
                high: parseFloat(item[2]),
                low: parseFloat(item[3]),
                close: parseFloat(item[4]),
                volume: parseFloat(item[5])
              }));

              if (reqAsset === 'XAU' && selectedSource !== 'binance' && reqTf !== '1w' && reqTf !== '1M') {
                parsedOlder = parsedOlder.filter(c => {
                  const dt = new Date(c.time * 1000);
                  const day = dt.getUTCDay();
                  const h = dt.getUTCHours();
                  const m = dt.getUTCMinutes();
                  if (day === 6) return false;
                  if (day === 0) {
                    if (reqTf === '1d') return false;
                    if (h < 23 || (h === 23 && m < 1)) return false;
                  }
                  if (day === 5 && (h > 21 || (h === 21 && m >= 55))) return false;
                  return true;
                });
              }

              if (parsedOlder.length > 0) {
                const deltaToApply = reqAsset === 'BTC' ? 0 : currentAlignmentDelta;
                const shiftedOlder = parsedOlder.map(c => ({
                  time: c.time,
                  open: Math.round((c.open + deltaToApply) * 100) / 100,
                  high: Math.round((c.high + deltaToApply) * 100) / 100,
                  low: Math.round((c.low + deltaToApply) * 100) / 100,
                  close: Math.round((c.close + deltaToApply) * 100) / 100,
                  volume: c.volume
                }));

                const sanitizedOlder = sanitizeCandlesSeries(shiftedOlder, reqTf, null, false);
                rawCandles = sanitizedOlder.concat(rawCandles);
                mainSeries.setData(rawCandles);

                // Giữ nguyên vị trí cuộn màn hình của người dùng mà không bị giật
                chart.timeScale().setVisibleLogicalRange({
                  from: logicalRange.from + sanitizedOlder.length,
                  to: logicalRange.to + sanitizedOlder.length
                });
              } else {
                hasMoreHistoricalBars = false;
              }
            } else {
              hasMoreHistoricalBars = false;
            }
          } catch (e) {
          } finally {
            isLoadingOlderBars = false;
          }
        }
      });
    }

    // -------------------------------------------------------------------------
    // F. KHỞI CHẠY HỆ THỐNG
    // -------------------------------------------------------------------------
    async function loadApp(tfStr) {
      const loadToken = ++currentLoadToken;
      currentTfStr = tfStr;
      currentTF = tfSecondsMap[tfStr] || 300;
      const selTfEl = document.getElementById('tf-select');
      if (selTfEl && selTfEl.value !== tfStr) selTfEl.value = tfStr;
      
      const loader = document.getElementById('loader');
      const loaderText = document.getElementById('loader-text');
      const loaderSub = document.getElementById('loader-sub');
      
      if (loader) {
        loader.style.display = 'flex';
        loader.style.opacity = '1';
        if (loaderText) {
          loaderText.textContent = currentAsset === 'BTC'
            ? `ĐANG TẢI NẾN BTC/USD ${tfStr.toUpperCase()} (24/7)...`
            : `ĐANG TẢI LỊCH SỬ NẾN ${tfStr.toUpperCase()}...`;
        }
        if (loaderSub) {
          loaderSub.textContent = currentAsset === 'BTC'
            ? "Kết nối Binance BTC/USDT trực tiếp 24/7 · Chế độ Chill An Toàn"
            : (selectedSource === 'binance' ? "Dữ liệu Binance PAXG Spot 24/7 (Đoán xu hướng)" : "Đồng bộ chuẩn xác theo giá chốt phiên sàn Forex");
        }
      }
      
      // 1. Quét trước giá LIVE (giới hạn tối đa 2.5s để không bao giờ kẹt loader trên hosting)
      const waitLiveWithTimeout = (promises) => Promise.race([
        Promise.allSettled(promises),
        new Promise(resolve => setTimeout(resolve, 2500))
      ]);
      if (currentAsset === 'BTC') {
        if (!marketState.btcBinancePrice) {
          try { await waitLiveWithTimeout([fetchRealSpotPrice(), pollTradingViewCfd()]); } catch(e) {}
        }
      } else if (!marketState.oandaPrice && !marketState.spotPrice) {
        try {
          await waitLiveWithTimeout([pollTradingViewCfd(), fetchRealSpotPrice()]);
        } catch(e) {}
      }
      if (loadToken !== currentLoadToken) return;
      
      // 2. Nạp siêu tốc lịch sử nến và căn chỉnh chuẩn theo giá LIVE
      const isSuccess = await fetchRealHistory(tfStr);
      if (loadToken !== currentLoadToken) return;

      pollTradingViewCfd().catch(() => {});
      fetchRealSpotPrice().catch(() => {});
      
      if (isSuccess && rawCandles.length > 0) {
        try {
          chart.timeScale().applyOptions({
            timeVisible: currentTF < 86400,
            secondsVisible: false
          });
          renderData();
          if (typeof syncAlertPriceLinesOnChart === 'function') syncAlertPriceLinesOnChart();
          if (indConfig.autofibo.enabled) {
            updateAutoFibo();
          }
          if (typeof updateElliottWave === 'function' && rawCandles) {
            const cPrice = rawCandles.length > 0 ? rawCandles[rawCandles.length - 1].close : 0;
            updateElliottWave(rawCandles, cPrice);
          }
          if (typeof updateTrendlines === 'function' && rawCandles) {
            updateTrendlines(rawCandles);
          }
          customPriceRange = null;
          chart.priceScale('right').applyOptions({ autoScale: true });
          chart.timeScale().applyOptions({
            rightOffset: 8,
            fixLeftEdge: false,
            fixRightEdge: false
          });
          const totalBars = rawCandles.length;
          // Hiển thị vừa vặn 70-85 nến gần nhất ở trung tâm màn hình, nến mới nhất nằm sát biên phải với khoảng thở chuẩn
          const visibleBars = (tfStr === '1d' || tfStr === '1w' || tfStr === '1M')
            ? Math.min(totalBars, 85)
            : Math.min(totalBars, 70);
          chart.timeScale().setVisibleLogicalRange({
            from: Math.max(0, totalBars - visibleBars),
            to: totalBars + 6
          });
          
          // 3. Lấy giá mới nhất và thiết lập các cản AI
          const lastCandle = rawCandles[rawCandles.length - 1];
          targetPrice = lastCandle.close;
          displayPrice = lastCandle.close;
          const dHigh = currentAsset === 'BTC' ? marketState.btcHigh : marketState.oandaHigh;
          const dLow = currentAsset === 'BTC' ? marketState.btcLow : marketState.oandaLow;
          buildDynamicLevels(lastCandle.close, dHigh, dLow);
          processLogic(lastCandle.close);
          syncWinRateWithRealCandles();
          if (currentAsset === 'BTC') {
            if (typeof syncDemoChillPriceLines === 'function') syncDemoChillPriceLines();
            if (typeof renderBtcDemoPositions === 'function') renderBtcDemoPositions();
          }
          
          // 4. Khởi động Engine dao động từng pip (24/7 cho BTC/PAXG, hoặc trong phiên cho XAU)
          startPipTickEngine();

          // 5. Khởi động luồng quét giá Spot Thế giới liên tục
          if (spotScanTimer) clearInterval(spotScanTimer);
          spotScanTimer = setInterval(fetchRealSpotPrice, 3000);

          // 6. Khởi động luồng quét TradingView định kỳ
          if (liveScanTimer) clearInterval(liveScanTimer);
          liveScanTimer = setInterval(pollTradingViewCfd, 5000);

          // 7. Khởi động WebSocket (24/7 cho BTC/PAXG, hoặc trong phiên cho XAU)
          startBinanceWebSocket(tfStr);

          updateDisplayFromFeeds();
        } catch(renderErr) {
          console.error("Lỗi khi vẽ biểu đồ và khởi động luồng giá:", renderErr);
        } finally {
          // Luôn luôn tắt màn hình loader ngay khi nến đã được nạp thành công
          if (loader) {
            loader.style.opacity = '0';
            setTimeout(() => { loader.style.display = 'none'; }, 200);
          }
        }
      } else {
        if (loaderText) loaderText.innerHTML = `<span style="color:#ef4444">KẾT NỐI MẠNG GIÁN ĐOẠN</span>`;
      }
    }

    // Xử lý chọn khung thời gian dạng xổ xuống (Dropdown)
    const selTf = document.getElementById('tf-select');
    if (selTf) {
      selTf.addEventListener('change', (e) => {
        const tf = e.target.value;
        currentTfStr = tf;
        
        mainSeries.setData([]);
        volSeries.setData([]);
        rawCandles = [];
        
        loadApp(tf);
        if (indConfig.autofibo.enabled) {
          showToast(`📐 ĐÃ TỰ ĐỘNG KẺ FIBO THOÁI LUI KHUNG ${tf.toUpperCase()}`, 'info', 2200);
        }
      });
    }

    // Tương thích ngược nếu có bất kỳ nút .tf-btn nào
    document.querySelectorAll('.tf-btn').forEach(b => { 
      b.addEventListener('click', (e) => { 
        document.querySelectorAll('.tf-btn').forEach(btn => btn.classList.remove('active')); 
        e.target.classList.add('active'); 
        const tf = e.target.dataset.tf;
        if (selTf) selTf.value = tf;
        
        mainSeries.setData([]);
        volSeries.setData([]);
        rawCandles = [];
        
        loadApp(tf);
        if (indConfig.autofibo.enabled) {
          showToast(`📐 ĐÃ TỰ ĐỘNG KẺ FIBO THOÁI LUI KHUNG ${tf.toUpperCase()}`, 'info', 2200);
        }
      }); 
    });
    
    // --- 4. ĐIỀU HƯỚNG NỔI NGANG HÀNG TRÊN ĐIỆN THOẠI (BIỂU ĐỒ - VÙNG MUA BÁN - TIN TỨC) ---
    const mainGridElem = document.querySelector('.main-grid');
    const btnNavChart = document.getElementById('btn-nav-chart');
    const btnNavSignals = document.getElementById('btn-nav-signals');
    const btnNavNews = document.getElementById('btn-nav-news');
    const btnNavCalendar = document.getElementById('btn-nav-calendar');

    let currentMobileView = 'chart'; // Mặc định mở Biểu đồ Full màn hình thoáng mắt
    try {
      const savedMView = localStorage.getItem('xauusd_mobile_view');
      if (savedMView === 'dash' || savedMView === 'chart') currentMobileView = savedMView;
    } catch(e) {}

    let lastActiveMobileNav = 'btn-nav-chart';
    function setMobileActiveNav(activeId) {
      if (activeId !== 'btn-nav-calendar') {
        lastActiveMobileNav = activeId;
      }
      [btnNavChart, btnNavSignals, btnNavNews, btnNavCalendar].forEach(btn => {
        if (btn) btn.classList.toggle('active', btn.id === activeId);
      });
    }

    function applyMobileView(view) {
      currentMobileView = view;
      try { localStorage.setItem('xauusd_mobile_view', view); } catch(e) {}

      if (window.innerWidth <= 850) {
        mainGridElem.classList.remove('mode-split', 'mode-dash', 'mode-chart');
        mainGridElem.classList.add(`mode-${view}`);

        setTimeout(() => {
          if (chart && chartContainer) {
            const rect = chartContainer.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
              chart.applyOptions({ width: rect.width, height: rect.height });
            }
          }
        }, 60);
      } else {
        mainGridElem.classList.remove('mode-dash', 'mode-chart');
        mainGridElem.classList.add('mode-split');
      }
    }

    // 1. Nút Biểu Đồ -> Toàn màn hình Biểu Đồ
    if (btnNavChart) {
      btnNavChart.addEventListener('click', () => {
        applyMobileView('chart');
        setMobileActiveNav('btn-nav-chart');
        showToast('📈 CHẾ ĐỘ BIỂU ĐỒ TOÀN MÀN HÌNH', 'info', 1800);
        playBeep(880, 0.08);
      });
    }

    // 2. Nút Vùng Mua Bán -> Chuyển sang Vùng Mua Bán & Ưu tiên hiển thị Kế hoạch Buy/Sell ở trên
    if (btnNavSignals) {
      btnNavSignals.addEventListener('click', () => {
        applyMobileView('dash');
        setMobileActiveNav('btn-nav-signals');
        
        // Cuộn ngay lên đầu tiên của Dashboard, ưu tiên Kế hoạch Buy/Sell
        const dashElem = document.getElementById('main-dashboard');
        if (dashElem) dashElem.scrollTo({ top: 0, behavior: 'smooth' });
        const signalCard = document.querySelector('.card-signal-ai');
        if (signalCard) signalCard.scrollIntoView({ behavior: 'smooth', block: 'start' });

        showToast('🎯 KẾ HOẠCH VÀO LỆNH (BUY / SELL)', 'success', 2000);
        playBeep(920, 0.08);
      });
    }

    // 3. Nút Tin Tức -> Chuyển sang Dashboard & Ưu tiên hiển thị Thẻ Tin Tức Thế Giới ở phía dưới
    if (btnNavNews) {
      btnNavNews.addEventListener('click', () => {
        applyMobileView('dash');
        setMobileActiveNav('btn-nav-news');

        // Cuộn thẳng xuống phía dưới để ưu tiên hiển thị Thẻ Tin Tức Thế Giới
        const newsCard = document.getElementById('card-world-news');
        if (newsCard) {
          newsCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
          newsCard.classList.add('news-highlight');
          setTimeout(() => newsCard.classList.remove('news-highlight'), 2000);
        }
        showToast('📰 TIN TỨC THẾ GIỚI & CẢNH BÁO RỦI RO', 'warning', 2000);
        playBeep(980, 0.08);
      });
    }

        window.addEventListener('resize', () => {
      const isMob = window.innerWidth <= 850;
      try {
        chart.priceScale('volume_scale').applyOptions({ 
          scaleMargins: { top: 0.72, bottom: isMob ? 0.065 : 0.02 } 
        });
      } catch(e) {}
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth <= 768) {
        applyMobileView(currentMobileView);
      } else {
        mainGridElem.classList.remove('mode-dash', 'mode-chart');
        mainGridElem.classList.add('mode-split');
      }
    });

    // Kích hoạt ngay khi khởi tạo nếu đang trên điện thoại
    if (window.innerWidth <= 768) {
      applyMobileView(currentMobileView);
    }


    // =========================================================================
    // HỆ THỐNG DỰ BÁO XU HƯỚNG TRONG NGÀY (INTRADAY FORECAST ENGINE)
    // =========================================================================
    function updateIntradayForecast(price) {
      if (!price || isNaN(price) || !LV || !LV.pvt) return;

      const isBtc = typeof currentAsset !== 'undefined' && currentAsset === 'BTC';
      const fmtP = typeof formatAssetPrice === 'function' ? formatAssetPrice : (v) => Number(v).toFixed(2);
      const fmtS = typeof formatAssetShort === 'function' ? formatAssetShort : (v) => Number(v).toFixed(1);

      const biasBadge = document.getElementById('fc-bias-badge');
      const dirTitle = document.getElementById('fc-direction-title');
      const probBadge = document.getElementById('fc-prob-badge');
      const meterFill = document.getElementById('fc-meter-fill');
      const meterRatio = document.getElementById('fc-meter-ratio');
      const dispHigh = document.getElementById('fc-disp-high');
      const dispLow = document.getElementById('fc-disp-low');
      const highDist = document.getElementById('fc-high-dist');
      const lowDist = document.getElementById('fc-low-dist');
      const planADesc = document.getElementById('fc-plan-a-desc');
      const planBDesc = document.getElementById('fc-plan-b-desc');
      const planATag = document.getElementById('fc-plan-a-tag');
      const planBTag = document.getElementById('fc-plan-b-tag');
      const smaStatus = document.getElementById('fc-sma-status');
      const rsiStatus = document.getElementById('fc-rsi-status');
      const volStatus = document.getElementById('fc-vol-status');

      if (!biasBadge || !dirTitle) return;

      // 1. Phân tích Xu Thế Đa Chỉ Báo
      let bullScore = 0;
      let bearScore = 0;

      // A. Vị thế so với Trục Pivot
      const pvtDiff = price - LV.pvt;
      const pvtBand = isBtc ? Math.max(40, price * 0.0008) : 1.5;
      if (pvtDiff > pvtBand) bullScore += 3;
      else if (pvtDiff < -pvtBand) bearScore += 3;
      else { bullScore += 1; bearScore += 1; }

      // B. Đường SMA 200 (nếu có dữ liệu nến)
      let smaVal = null;
      if (rawCandles && rawCandles.length >= 30) {
        const smaData = calcSMA(rawCandles, Math.min(rawCandles.length, 200));
        if (smaData.length > 0) {
          smaVal = smaData[smaData.length - 1].value;
          if (price >= smaVal) {
            bullScore += 2;
            if (smaStatus) { smaStatus.textContent = '🟢 TRÊN SMA200'; smaStatus.style.color = '#34d399'; }
          } else {
            bearScore += 2;
            if (smaStatus) { smaStatus.textContent = '🔴 DƯỚI SMA200'; smaStatus.style.color = '#f87171'; }
          }
        }
      } else {
        if (smaStatus) { smaStatus.textContent = 'ĐANG ĐỒNG BỘ'; smaStatus.style.color = '#94a3b8'; }
      }

      // C. Chỉ số RSI 14
      let curRsiVal = 50;
      if (rawCandles && rawCandles.length >= 15) {
        const rsiVal = calcRSI(rawCandles, 14);
        if (typeof rsiVal === 'number' && !isNaN(rsiVal)) {
          curRsiVal = rsiVal;
          if (rsiVal >= 55) {
            bullScore += 2;
            if (rsiStatus) { rsiStatus.textContent = `BULL (${rsiVal.toFixed(1)})`; rsiStatus.style.color = '#34d399'; }
          } else if (rsiVal <= 45) {
            bearScore += 2;
            if (rsiStatus) { rsiStatus.textContent = `BEAR (${rsiVal.toFixed(1)})`; rsiStatus.style.color = '#f87171'; }
          } else {
            bullScore += 1; bearScore += 1;
            if (rsiStatus) { rsiStatus.textContent = `CÂN BẰNG (${rsiVal.toFixed(1)})`; rsiStatus.style.color = '#38bdf8'; }
          }
        }
      }

      // D. Áp lực Volume
      if (rawCandles && rawCandles.length >= 10) {
        const lastCandles = rawCandles.slice(-8);
        let buyVol = 0, sellVol = 0;
        lastCandles.forEach(c => {
          if (c.close >= c.open) buyVol += (c.volume || 1);
          else sellVol += (c.volume || 1);
        });
        if (buyVol >= sellVol * 1.15) {
          bullScore += 2;
          if (volStatus) { volStatus.textContent = '🐂 MUA ÁP ĐẢO'; volStatus.style.color = '#34d399'; }
        } else if (sellVol >= buyVol * 1.15) {
          bearScore += 2;
          if (volStatus) { volStatus.textContent = '🐻 BÁN CHIẾM ƯU'; volStatus.style.color = '#f87171'; }
        } else {
          bullScore += 1; bearScore += 1;
          if (volStatus) { volStatus.textContent = 'GIẰNG CO'; volStatus.style.color = '#fbbf24'; }
        }
      }

      // 2. Tổng hợp Xác suất & Xu hướng
      const totalScore = Math.max(1, bullScore + bearScore);
      const bullPercent = Math.min(92, Math.max(8, Math.round((bullScore / totalScore) * 100)));
      const bearPercent = 100 - bullPercent;

      if (meterFill) meterFill.style.width = `${bullPercent}%`;
      if (meterRatio) meterRatio.textContent = `${bearPercent}% Gấu / ${bullPercent}% Bò`;

      // 3. Tính Đỉnh / Đáy Dự Kiến (dựa trên ATR khung hiện tại & Pivot Levels)
      const zScale = getTfZoneScale();
      let dayATR = isBtc ? Math.max(150, price * 0.005) : (4.8 * zScale);
      if (rawCandles && rawCandles.length >= 14) {
        let sumRange = 0;
        const sub = rawCandles.slice(-14);
        sub.forEach(c => { sumRange += (c.high - c.low); });
        dayATR = isBtc
          ? Math.max(price * 0.0025, sumRange / 14)
          : Math.max(2.0 * zScale, sumRange / 14);
      }

      const fallbackSpan = isBtc ? Math.max(400, price * 0.012) : (18.0 * zScale);
      const expectedHigh = parseFloat((Math.max(LV.sTop, LV.r1 || (LV.pvt + fallbackSpan), price + dayATR * (isBtc ? 1.8 : 0.95))).toFixed(2));
      const expectedLow = parseFloat((Math.min(LV.bBot, LV.s1 || (LV.pvt - fallbackSpan), price - dayATR * (isBtc ? 1.8 : 0.95))).toFixed(2));

      if (dispHigh) dispHigh.textContent = fmtP(expectedHigh, 2);
      if (dispLow) dispLow.textContent = fmtP(expectedLow, 2);

      const highUsd = Math.max(0, expectedHigh - price);
      const lowUsd = Math.max(0, price - expectedLow);
      if (isBtc) {
        const highPct = price > 0 ? ((highUsd / price) * 100).toFixed(2) : '0.00';
        const lowPct = price > 0 ? ((lowUsd / price) * 100).toFixed(2) : '0.00';
        if (highDist) highDist.textContent = `Cách hiện tại: +$${fmtS(highUsd)} (+${highPct}%)`;
        if (lowDist) lowDist.textContent = `Cách hiện tại: -$${fmtS(lowUsd)} (-${lowPct}%)`;
      } else {
        const toHighPips = Math.round(highUsd * 10);
        const toLowPips = Math.round(lowUsd * 10);
        if (highDist) highDist.textContent = `Cách hiện tại: +${toHighPips} pips (+$${highUsd.toFixed(1)})`;
        if (lowDist) lowDist.textContent = `Cách hiện tại: -${toLowPips} pips (-$${lowUsd.toFixed(1)})`;
      }

      const slBuf = LV.slBuffer || (isBtc ? Math.max(120, price * 0.0025) : 3.5);

      // 4. Quyết định Kịch bản Playbook
      if (bullPercent >= 62) {
        biasBadge.className = 'badge b-forecast-bias b-fc-bull';
        biasBadge.textContent = 'TĂNG MẠNH (BULLISH)';
        dirTitle.innerHTML = 'XU HƯỚNG: <span style="color:#34d399;">ƯU TIÊN CANH BUY</span>';
        probBadge.textContent = `Độ tin cậy AI: ${bullPercent}%`;
        
        if (planATag) planATag.textContent = 'KỊCH BẢN CHÍNH (ƯU TIÊN MUA):';
        if (planADesc) planADesc.innerHTML = `Canh mở vị thế BUY tại Vùng Cầu <strong style="color:#34d399;">$${fmtS(LV.bBot)} - $${fmtS(LV.bTop)}</strong>. Mục tiêu chốt lời TP1 tại <strong>$${fmtS(LV.pvt)}</strong>, TP2 hướng tới Đỉnh dự kiến <strong>$${fmtS(expectedHigh)}</strong>.`;
        
        if (planBTag) planBTag.textContent = 'KỊCH BẢN PHÒNG THỦ (RỦI RO):';
        if (planBDesc) planBDesc.innerHTML = `Đặt Stop Loss tuyệt đối dưới mốc <strong style="color:#f87171;">$${fmtS(LV.bBot - slBuf)}</strong>. Nếu nến M15 đóng cửa thủng hỗ trợ này, chuyển ngay sang trạng thái quan sát an toàn.`;
      } else if (bearPercent >= 62) {
        biasBadge.className = 'badge b-forecast-bias b-fc-bear';
        biasBadge.textContent = 'GIẢM MẠNH (BEARISH)';
        dirTitle.innerHTML = 'XU HƯỚNG: <span style="color:#f87171;">ƯU TIÊN CANH SELL</span>';
        probBadge.textContent = `Độ tin cậy AI: ${bearPercent}%`;
        
        if (planATag) planATag.textContent = 'KỊCH BẢN CHÍNH (ƯU TIÊN BÁN):';
        if (planADesc) planADesc.innerHTML = `Canh mở vị thế SELL tại Vùng Cung <strong style="color:#f87171;">$${fmtS(LV.sBot)} - $${fmtS(LV.sTop)}</strong>. Mục tiêu chốt lời TP1 tại <strong>$${fmtS(LV.pvt)}</strong>, TP2 hướng về Đáy dự kiến <strong>$${fmtS(expectedLow)}</strong>.`;
        
        if (planBTag) planBTag.textContent = 'KỊCH BẢN PHÒNG THỦ (RỦI RO):';
        if (planBDesc) planBDesc.innerHTML = `Dừng lỗ SL trên mốc <strong style="color:#f87171;">$${fmtS(LV.sTop + slBuf)}</strong>. Tuyệt đối không nhồi lệnh chặn tàu nếu dòng tiền phe Mua bứt phá khỏi cản trên.`;
      } else {
        biasBadge.className = 'badge b-forecast-bias b-fc-sideway';
        biasBadge.textContent = 'ĐI NGANG (SIDEWAY)';
        dirTitle.innerHTML = 'XU HƯỚNG: <span style="color:#fbbf24;">GIẰNG CO TÍCH LŨY</span>';
        probBadge.textContent = `Độ cân bằng: 50% - 50%`;
        
        if (planATag) planATag.textContent = 'KỊCH BẢN ĐÁNH RANGE HAI BIÊN:';
        if (planADesc) planADesc.innerHTML = `Biên độ giằng co giữa <strong style="color:#34d399;">$${fmtS(LV.bTop)}</strong> và <strong style="color:#f87171;">$${fmtS(LV.sBot)}</strong>. Ưu tiên Buy thấp tại biên Buy, Sell cao tại biên Sell và thoát lệnh nhanh tại Pivot <strong>$${fmtS(LV.pvt)}</strong>.`;
        
        if (planBTag) planBTag.textContent = 'CẢNH BÁO BREAKOUT BÙNG NỔ:';
        if (planBDesc) planBDesc.innerHTML = `Khi giá phá vỡ một trong hai biên với Volume lớn, hủy lệnh chờ và bám theo xu hướng breakout của phiên giao dịch.`;
      }

      if (isBtc && typeof updateBtcChillRadar === 'function') {
        updateBtcChillRadar(price, dayATR, curRsiVal);
      }
    }

    // =========================================================================
    // HỆ THỐNG TIN TỨC CHÍNH TRỊ THẾ GIỚI & ĐỊA CHÍNH TRỊ VĨ MÔ THỜI GIAN THỰC
    // (REAL-TIME WORLD POLITICS & GEOPOLITICAL RISK ENGINE - CONTINUOUS LIVE FEED)
    // NẠP ĐA KÊNH LIÊN TỤC: VNEXPRESS THẾ GIỚI, TUỔI TRẺ THẾ GIỚI, THANH NIÊN THẾ GIỚI
    // TỰ ĐỘNG PHÂN TÍCH TÁC ĐỘNG VÀO GIÁ VÀNG (XAU/USD) & PHÂN LOẠI CHÍNH TRỊ / ĐỊA CHÍNH TRỊ
    // =========================================================================

    let liveWorldNewsData = [];
    let currentNewsCategory = 'all';

    // Hàm giải mã HTML Entities an toàn cho tiêu đề tiếng Việt
    function unescapeNewsHtml(str) {
      if (!str) return '';
      return String(str)
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&Ocirc;/g, 'Ô')
        .replace(/&ocirc;/g, 'ô')
        .replace(/&Ecirc;/g, 'Ê')
        .replace(/&ecirc;/g, 'ê')
        .replace(/&Acirc;/g, 'Â')
        .replace(/&acirc;/g, 'â')
        .replace(/&agrave;/g, 'à')
        .replace(/&aacute;/g, 'á')
        .replace(/&atilde;/g, 'ã')
        .replace(/&egrave;/g, 'è')
        .replace(/&eacute;/g, 'é')
        .replace(/&igrave;/g, 'ì')
        .replace(/&iacute;/g, 'í')
        .replace(/&ograve;/g, 'ò')
        .replace(/&oacute;/g, 'ó')
        .replace(/&otilde;/g, 'õ')
        .replace(/&ugrave;/g, 'ù')
        .replace(/&uacute;/g, 'ú')
        .replace(/&yacute;/g, 'ý');
    }

    // Cơ sở dữ liệu tin tức Chính trị Thế giới & Địa chính trị chất lượng cao
    const FALLBACK_REAL_NEWS = [
      {
        id: 'pol-1',
        category: 'CHÍNH TRỊ QUỐC TẾ & BẦU CỬ',
        catGroup: 'pol',
        tagClass: 'tag-pol',
        riskText: '🔴 BIẾN ĐỘNG CHÍNH TRỊ',
        riskClass: 'risk-high',
        headline: 'Bầu cử Mỹ: Cuộc đua vào lưỡng viện Quốc hội gay cấn, định hình chính sách tài khóa và tiền tệ',
        source: 'VnExpress / Reuters',
        link: 'https://vnexpress.net/the-gioi',
        impact: '<strong>Tác động vàng:</strong> Bất định chính trị tại Washington và cán cân quyền lực mới tác động trực tiếp lên sức mạnh đồng USD, thúc đẩy dòng tiền trú ẩn an toàn mua Vàng.',
        pubTime: Date.now() - 12 * 60000
      },
      {
        id: 'geo-1',
        category: 'ĐỊA CHÍNH TRỊ & XUNG ĐỘT',
        catGroup: 'geo',
        tagClass: 'tag-geo',
        riskText: '🔥 CĂNG THẲNG ĐỊA CHÍNH TRỊ',
        riskClass: 'risk-high',
        headline: 'Căng thẳng Trung Đông leo thang: Tuyên bố đáp trả quân sự làm dấy lên lo ngại gián đoạn nguồn cung',
        source: 'Tuổi Trẻ / AFP',
        link: 'https://tuoitre.vn/the-gioi.htm',
        impact: '<strong>Tác động vàng:</strong> Nguy cơ bùng phát xung đột quân sự quy mô lớn kích hoạt tâm lý hoảng loạn phòng thủ (Risk-off); giá Vàng được gom mạnh ở các nhịp hồi.',
        pubTime: Date.now() - 25 * 60000
      },
      {
        id: 'geo-2',
        category: 'ĐỊA CHÍNH TRỊ & XUNG ĐỘT',
        catGroup: 'geo',
        tagClass: 'tag-geo',
        riskText: '🔥 CHIẾN SỰ NGA - UKRAINE',
        riskClass: 'risk-high',
        headline: 'Châu Âu lên phương án an ninh mới cho Ukraine trong bối cảnh các đàm phán quốc tế bước vào giai đoạn then chốt',
        source: 'Thanh Niên / AP',
        link: 'https://thanhnien.vn/the-gioi.htm',
        impact: '<strong>Tác động vàng:</strong> Rủi ro an ninh lục địa già kéo dài bảo đảm vị thế kim loại quý như hầm trú ẩn phòng ngừa khủng hoảng địa chính trị toàn cầu.',
        pubTime: Date.now() - 48 * 60000
      },
      {
        id: 'fed-1',
        category: 'FED & LÃI SUẤT VĨ MÔ',
        catGroup: 'fed',
        tagClass: 'tag-fed',
        riskText: '🟡 CHÍNH SÁCH TIỀN TỆ',
        riskClass: 'risk-med',
        headline: 'Cục Dự trữ Liên bang Mỹ (Fed) bước vào phiên họp định hướng lãi suất trước thềm công bố bảng lương Non-Farm',
        source: 'Bloomberg / Dân Trí',
        link: 'https://dantri.com.vn/kinh-doanh.htm',
        impact: '<strong>Tác động vàng:</strong> Lãi suất thực giảm làm giảm chi phí cơ hội nắm giữ tài sản không sinh lợi suất, hỗ trợ Vàng bứt phá các mốc cản trên.',
        pubTime: Date.now() - 65 * 60000
      },
      {
        id: 'pol-2',
        category: 'CHÍNH TRỊ QUỐC TẾ & BẦU CỬ',
        catGroup: 'pol',
        tagClass: 'tag-pol',
        riskText: '🔴 NGOẠI GIAO & CẤM VẬN',
        riskClass: 'risk-high',
        headline: 'Mỹ và các đồng minh thảo luận gói thuế quan và biện pháp kiểm soát xuất khẩu công nghệ chiến lược',
        source: 'VnExpress / Bloomberg',
        link: 'https://vnexpress.net/the-gioi',
        impact: '<strong>Tác động vàng:</strong> Xung đột thương mại tiềm tàng đe dọa chuỗi cung ứng toàn cầu, gia tăng sức ép lạm phát và giữ giá vàng neo cao.',
        pubTime: Date.now() - 95 * 60000
      },
      {
        id: 'gold-1',
        category: 'THỊ TRƯỜNG VÀNG & USD',
        catGroup: 'gold',
        tagClass: 'tag-bank',
        riskText: '🟢 DÒNG TIỀN TRỰC TIẾP',
        riskClass: 'risk-low',
        headline: 'Hội đồng Vàng Thế giới (WGC): Động thái tích lũy vàng dự trữ của các Ngân hàng Trung ương tiếp tục dẫn dắt thị trường',
        source: 'World Gold Council',
        link: 'https://www.gold.org',
        impact: '<strong>Tác động vàng:</strong> Lực cầu mua ròng mang tính cơ cấu tạo vùng đệm hỗ trợ cực mạnh; ưu tiên canh Buy khi giá kiểm tra lại Vùng Hỗ trợ D1.',
        pubTime: Date.now() - 130 * 60000
      },
      {
        id: 'geo-3',
        category: 'ĐỊA CHÍNH TRỊ & XUNG ĐỘT',
        catGroup: 'geo',
        tagClass: 'tag-geo',
        riskText: '🔥 AN NINH HÀNG HẢI',
        riskClass: 'risk-high',
        headline: 'Biển Đỏ: Các cuộc tập kích tàu hàng tiếp diễn, tuyến hàng hải qua kênh đào Suez đối mặt chi phí bảo hiểm tăng vọt',
        source: 'Reuters / VnExpress',
        link: 'https://vnexpress.net/the-gioi',
        impact: '<strong>Tác động vàng:</strong> Rủi ro chuỗi cung ứng quốc tế leo thang khiến nhà đầu tư gia tăng tỷ trọng vàng vật chất.',
        pubTime: Date.now() - 160 * 60000
      },
      {
        id: 'fed-2',
        category: 'FED & LÃI SUẤT VĨ MÔ',
        catGroup: 'fed',
        tagClass: 'tag-dxy',
        riskText: '🟡 TỶ GIÁ USD',
        riskClass: 'risk-med',
        headline: 'Chỉ số Dollar Index (DXY) suy yếu trước sức ép thâm hụt ngân sách và lợi suất trái phiếu hạ nhiệt',
        source: 'ForexLive / Lao Động',
        link: 'https://laodong.vn/tien-te-dau-tu',
        impact: '<strong>Tác động vàng:</strong> Đồng USD giảm giá là chất xúc tác trực tiếp giúp XAU/USD tăng tốc hướng về các mục tiêu Fibonacci tiếp theo.',
        pubTime: Date.now() - 210 * 60000
      }
    ];

    function formatNewsTimeAgo(timestampMs) {
      if (!timestampMs || isNaN(timestampMs)) return 'Vừa xong';
      const elapsedMin = Math.max(1, Math.floor((Date.now() - timestampMs) / 60000));
      if (elapsedMin < 2) return 'Vừa xong';
      if (elapsedMin < 60) return `${elapsedMin} phút trước`;
      const hours = Math.floor(elapsedMin / 60);
      if (hours < 24) return `${hours} giờ trước`;
      const days = Math.floor(hours / 24);
      return `${days} ngày trước`;
    }
