class QRCodeScanner {
    constructor() {
        // 使用默认配置的多格式读取器，通常识别率更高
        this.codeReader = new ZXing.BrowserMultiFormatReader();
        
        // 配置识别提示
        const hints = new Map();
        hints.set(ZXing.DecodeHintType.TRY_HARDER, true);
        hints.set(ZXing.DecodeHintType.PURE_BARCODE, false);
        
        // 设置可能的格式（包含所有常见格式）
        const formats = [
            ZXing.BarcodeFormat.QR_CODE,
            ZXing.BarcodeFormat.CODE_128,
            ZXing.BarcodeFormat.CODE_39,
            ZXing.BarcodeFormat.CODE_93,
            ZXing.BarcodeFormat.EAN_13,
            ZXing.BarcodeFormat.EAN_8,
            ZXing.BarcodeFormat.UPC_A,
            ZXing.BarcodeFormat.UPC_E,
            ZXing.BarcodeFormat.CODABAR,
            ZXing.BarcodeFormat.ITF,
            ZXing.BarcodeFormat.RSS_14,
            ZXing.BarcodeFormat.RSS_EXPANDED,
            ZXing.BarcodeFormat.DATA_MATRIX,
            ZXing.BarcodeFormat.PDF_417,
            ZXing.BarcodeFormat.AZTEC,
            ZXing.BarcodeFormat.MAXICODE
        ];
        hints.set(ZXing.DecodeHintType.POSSIBLE_FORMATS, formats);
        
        // 应用配置
        this.codeReader.hints = hints;
        
        this.scanning = false;
        this.scanHistory = this.loadHistory();
        
        this.initElements();
        this.bindEvents();
        this.updateStats();
        this.renderHistory();
    }
    
    initElements() {
        this.video = document.getElementById('video');
        this.canvas = document.getElementById('canvas');
        this.startBtn = document.getElementById('start-scan');
        this.stopBtn = document.getElementById('stop-scan');
        this.testBtn = document.getElementById('test-scan');
        this.resultSection = document.getElementById('result-section');
        this.scanResult = document.getElementById('scan-result');
        this.saveBtn = document.getElementById('save-result');
        this.totalScans = document.getElementById('total-scans');
        this.todayScans = document.getElementById('today-scans');
        this.historyList = document.getElementById('history-list');
        this.clearBtn = document.getElementById('clear-history');
        this.exportBtn = document.getElementById('export-data');
        
        this.currentResult = null;
    }
    
    bindEvents() {
        this.startBtn.addEventListener('click', () => this.startScanning());
        this.stopBtn.addEventListener('click', () => this.stopScanning());
        this.testBtn.addEventListener('click', () => this.testRecognition());
        this.saveBtn.addEventListener('click', () => this.saveResult());
        this.clearBtn.addEventListener('click', () => this.clearHistory());
        this.exportBtn.addEventListener('click', () => this.exportData());
    }
    
    async startScanning() {
        try {
            // 检查是否支持摄像头API
            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                throw new Error('浏览器不支持摄像头API');
            }
            
            // 检查是否为安全环境
            const isSecure = location.protocol === 'https:' || 
                           location.hostname === 'localhost' || 
                           location.hostname === '127.0.0.1' ||
                           location.hostname.endsWith('.github.io');
            
            if (!isSecure) {
                this.showCameraWarning();
                return;
            }
            
            this.startBtn.style.display = 'none';
            this.stopBtn.style.display = 'inline-block';
            this.resultSection.style.display = 'none';
            
            // 显示加载提示
            this.showToast('正在启动摄像头...');
            
            // 检测是否为移动设备
            const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
            
            const constraints = {
                video: { 
                    facingMode: isMobile ? { exact: 'environment' } : { ideal: 'environment' },
                    width: { ideal: isMobile ? 720 : 1280, min: 320 },
                    height: { ideal: isMobile ? 480 : 720, min: 240 }
                }
            };
            
            // 如果是移动设备，先尝试后置摄像头，失败后尝试前置
            let stream;
            try {
                stream = await navigator.mediaDevices.getUserMedia(constraints);
            } catch (error) {
                if (isMobile && error.name === 'OverconstrainedError') {
                    // 如果后置摄像头失败，尝试前置摄像头
                    console.log('后置摄像头不可用，尝试前置摄像头');
                    constraints.video.facingMode = { ideal: 'user' };
                    stream = await navigator.mediaDevices.getUserMedia(constraints);
                } else {
                    throw error;
                }
            }
            
            // stream已经在上面获取了
            
            this.video.srcObject = stream;
            this.scanning = true;
            
            // 等待视频加载
            this.video.onloadedmetadata = () => {
                this.showToast('摄像头已启动，请对准条形码');
                // 开始扫描
                this.startDecoding();
            };
            
        } catch (error) {
            console.error('启动扫码失败:', error);
            let errorMessage = '无法访问摄像头';
            let suggestions = [];
            
            if (error.name === 'NotAllowedError') {
                errorMessage = '摄像头权限被拒绝';
                suggestions = [
                    '请点击地址栏的摄像头图标允许访问',
                    '或在浏览器设置中允许此网站访问摄像头',
                    '刷新页面重新尝试'
                ];
            } else if (error.name === 'NotFoundError') {
                errorMessage = '未找到摄像头设备';
                suggestions = [
                    '请确认设备有摄像头',
                    '检查摄像头是否被其他应用占用'
                ];
            } else if (error.name === 'NotSupportedError') {
                errorMessage = '浏览器不支持摄像头功能';
                suggestions = [
                    '请使用Chrome、Safari、Firefox等现代浏览器',
                    '确保浏览器版本较新'
                ];
            } else if (error.name === 'OverconstrainedError') {
                errorMessage = '摄像头配置不支持';
                suggestions = [
                    '设备摄像头不支持所需配置',
                    '尝试使用其他设备'
                ];
            } else if (error.message.includes('HTTPS')) {
                errorMessage = '需要HTTPS环境才能访问摄像头';
                suggestions = [
                    '请部署到GitHub Pages等HTTPS环境',
                    '或使用localhost进行本地测试'
                ];
            }
            
            this.showDetailedError(errorMessage, suggestions);
            this.resetScanUI();
        }
    }
    
    stopScanning() {
        this.scanning = false;
        this.codeReader.reset();
        
        if (this.video.srcObject) {
            const tracks = this.video.srcObject.getTracks();
            tracks.forEach(track => track.stop());
            this.video.srcObject = null;
        }
        
        this.resetScanUI();
    }
    
    resetScanUI() {
        this.startBtn.style.display = 'inline-block';
        this.stopBtn.style.display = 'none';
    }
    
    startDecoding() {
        if (!this.scanning) return;
        
        try {
            // 显示调试信息
            this.showDebugInfo('开始扫码识别...');
            
            // 使用ZXing的连续解码功能
            this.codeReader.decodeFromVideoDevice(null, this.video, (result, err) => {
                if (result && this.scanning) {
                    console.log('扫码成功:', result);
                    this.showDebugInfo(`识别成功: ${result.text} (${result.format})`);
                    this.handleScanResult(result);
                } else if (err && !(err instanceof ZXing.NotFoundException)) {
                    console.log('扫码错误:', err);
                    this.showDebugInfo(`扫码错误: ${err.message}`);
                }
            });
            
        } catch (error) {
            console.error('启动解码失败:', error);
            this.showDebugInfo(`启动失败: ${error.message}`);
            this.showToast('扫码启动失败，请重试');
        }
    }
    
    showDebugInfo(message) {
        const debugSection = document.getElementById('debug-info');
        const debugContent = document.getElementById('debug-content');
        
        if (debugSection && debugContent) {
            const timestamp = new Date().toLocaleTimeString();
            debugContent.innerHTML += `[${timestamp}] ${message}<br>`;
            debugSection.style.display = 'block';
            
            // 保持最新的10条记录
            const lines = debugContent.innerHTML.split('<br>');
            if (lines.length > 10) {
                debugContent.innerHTML = lines.slice(-10).join('<br>');
            }
        }
    }
    
    handleScanResult(result) {
        this.stopScanning();
        
        const text = typeof result === 'string' ? result : result.text;
        const format = typeof result === 'object' && result.format ? result.format : '未知格式';
        
        this.currentResult = {
            content: text,
            format: format,
            timestamp: new Date().toISOString()
        };
        
        this.scanResult.textContent = text;
        
        // 显示格式信息
        const formatElement = document.getElementById('scan-format');
        if (formatElement) {
            formatElement.textContent = `格式: ${this.getFormatName(format)}`;
        }
        
        this.resultSection.style.display = 'block';
        
        // 震动反馈（如果支持）
        if (navigator.vibrate) {
            navigator.vibrate(200);
        }
    }
    
    getFormatName(format) {
        const formatNames = {
            'QR_CODE': '二维码',
            'CODE_128': 'Code-128',
            'CODE_39': 'Code-39',
            'CODE_93': 'Code-93',
            'EAN_13': 'EAN-13',
            'EAN_8': 'EAN-8',
            'UPC_A': 'UPC-A',
            'UPC_E': 'UPC-E',
            'CODABAR': 'Codabar',
            'ITF': 'ITF',
            'DATA_MATRIX': 'Data Matrix',
            'PDF_417': 'PDF-417'
        };
        return formatNames[format] || format || '未知格式';
    }
    
    saveResult() {
        if (this.currentResult) {
            this.scanHistory.unshift(this.currentResult);
            this.saveHistory();
            this.updateStats();
            this.renderHistory();
            
            this.resultSection.style.display = 'none';
            this.currentResult = null;
            
            // 显示保存成功提示
            this.showToast('扫码结果已保存');
        }
    }
    
    loadHistory() {
        const saved = localStorage.getItem('qr_scan_history');
        return saved ? JSON.parse(saved) : [];
    }
    
    saveHistory() {
        localStorage.setItem('qr_scan_history', JSON.stringify(this.scanHistory));
    }
    
    updateStats() {
        const total = this.scanHistory.length;
        const today = this.getTodayScans();
        
        this.totalScans.textContent = total;
        this.todayScans.textContent = today;
    }
    
    getTodayScans() {
        const today = new Date().toDateString();
        return this.scanHistory.filter(item => {
            const itemDate = new Date(item.timestamp).toDateString();
            return itemDate === today;
        }).length;
    }
    
    renderHistory() {
        if (this.scanHistory.length === 0) {
            this.historyList.innerHTML = '<p style="text-align: center; color: #666; padding: 20px;">暂无扫码记录</p>';
            return;
        }
        
        const html = this.scanHistory.map(item => {
            const date = new Date(item.timestamp);
            const timeStr = date.toLocaleString('zh-CN');
            const formatInfo = item.format ? `<span class="history-format">${this.getFormatName(item.format)}</span>` : '';
            
            return `
                <div class="history-item">
                    <div class="history-time">${timeStr} ${formatInfo}</div>
                    <div class="history-content">${this.escapeHtml(item.content)}</div>
                </div>
            `;
        }).join('');
        
        this.historyList.innerHTML = html;
    }
    
    clearHistory() {
        if (confirm('确定要清空所有扫码历史吗？')) {
            this.scanHistory = [];
            this.saveHistory();
            this.updateStats();
            this.renderHistory();
            this.showToast('历史记录已清空');
        }
    }
    
    exportData() {
        if (this.scanHistory.length === 0) {
            alert('没有数据可以导出');
            return;
        }
        
        const data = this.scanHistory.map(item => ({
            时间: new Date(item.timestamp).toLocaleString('zh-CN'),
            内容: item.content
        }));
        
        const csv = this.convertToCSV(data);
        const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        
        if (link.download !== undefined) {
            const url = URL.createObjectURL(blob);
            link.setAttribute('href', url);
            link.setAttribute('download', `扫码记录_${new Date().toISOString().split('T')[0]}.csv`);
            link.style.visibility = 'hidden';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            this.showToast('数据导出成功');
        }
    }
    
    convertToCSV(data) {
        const headers = Object.keys(data[0]);
        const csvContent = [
            headers.join(','),
            ...data.map(row => headers.map(header => `"${row[header]}"`).join(','))
        ].join('\n');
        
        return csvContent;
    }
    
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    
    showCameraWarning() {
        const warningDiv = document.createElement('div');
        warningDiv.innerHTML = `
            <div style="background: #fff3cd; border: 1px solid #ffeaa7; border-radius: 8px; padding: 20px; margin: 20px 0;">
                <h4 style="color: #856404; margin: 0 0 10px 0;">⚠️ 摄像头访问受限</h4>
                <p style="color: #856404; margin: 0 0 15px 0;">
                    当前环境不支持摄像头访问。要使用扫码功能，请：
                </p>
                <ol style="color: #856404; margin: 0 0 15px 20px;">
                    <li>部署到HTTPS环境（如GitHub Pages）</li>
                    <li>或使用 <code>localhost</code> 访问</li>
                </ol>
                <div style="margin-top: 15px;">
                    <button onclick="this.parentElement.parentElement.remove()" 
                            style="background: #28a745; color: white; border: none; padding: 8px 16px; border-radius: 4px; cursor: pointer;">
                        我知道了
                    </button>
                    <button onclick="window.scannerDemo.showDemo()" 
                            style="background: #007bff; color: white; border: none; padding: 8px 16px; border-radius: 4px; cursor: pointer; margin-left: 10px;">
                        查看演示
                    </button>
                </div>
            </div>
        `;
        
        const scanSection = document.querySelector('.scan-section');
        scanSection.insertBefore(warningDiv, scanSection.firstChild);
        
        this.resetScanUI();
    }
    
    showDemo() {
        // 模拟扫码结果用于演示
        const demoResults = [
            { text: 'https://www.example.com', format: 'QR_CODE' },
            { text: '1234567890123', format: 'EAN_13' },
            { text: 'DEMO123456', format: 'CODE_128' },
            { text: 'https://github.com/user/repo', format: 'QR_CODE' }
        ];
        
        const randomResult = demoResults[Math.floor(Math.random() * demoResults.length)];
        this.handleScanResult(randomResult);
        
        this.showToast('这是演示数据，实际使用需要HTTPS环境');
    }
    
    showDetailedError(errorMessage, suggestions) {
        const errorDiv = document.createElement('div');
        const suggestionsList = suggestions.map(s => `<li>${s}</li>`).join('');
        
        errorDiv.innerHTML = `
            <div style="background: #f8d7da; border: 1px solid #f5c6cb; border-radius: 8px; padding: 20px; margin: 20px 0; color: #721c24;">
                <h4 style="margin: 0 0 10px 0;">❌ ${errorMessage}</h4>
                <p style="margin: 0 0 10px 0;">解决建议：</p>
                <ul style="margin: 0 0 15px 20px; padding: 0;">
                    ${suggestionsList}
                </ul>
                <div style="margin-top: 15px;">
                    <button onclick="this.parentElement.parentElement.remove()" 
                            style="background: #dc3545; color: white; border: none; padding: 8px 16px; border-radius: 4px; cursor: pointer;">
                        关闭
                    </button>
                    <button onclick="window.scannerDemo.showDemo()" 
                            style="background: #007bff; color: white; border: none; padding: 8px 16px; border-radius: 4px; cursor: pointer; margin-left: 10px;">
                        查看演示
                    </button>
                </div>
            </div>
        `;
        
        const scanSection = document.querySelector('.scan-section');
        // 移除之前的错误提示
        const existingError = scanSection.querySelector('[style*="f8d7da"]');
        if (existingError) {
            existingError.parentElement.remove();
        }
        
        scanSection.insertBefore(errorDiv, scanSection.firstChild);
    }
    
    testRecognition() {
        // 测试不同类型的条码识别
        const testCodes = [
            { text: 'https://github.com/test', format: 'QR_CODE' },
            { text: '1234567890123', format: 'EAN_13' },
            { text: '12345678', format: 'EAN_8' },
            { text: 'TEST123456', format: 'CODE_128' },
            { text: 'ABCD1234', format: 'CODE_39' },
            { text: '123456789012', format: 'UPC_A' }
        ];
        
        const randomCode = testCodes[Math.floor(Math.random() * testCodes.length)];
        
        console.log('测试识别:', randomCode);
        this.handleScanResult(randomCode);
        this.showToast(`测试识别: ${this.getFormatName(randomCode.format)}`);
    }
    
    showToast(message) {
        const toast = document.createElement('div');
        toast.textContent = message;
        toast.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: rgba(0,0,0,0.8);
            color: white;
            padding: 12px 24px;
            border-radius: 25px;
            z-index: 1000;
            font-size: 14px;
        `;
        
        document.body.appendChild(toast);
        
        setTimeout(() => {
            if (document.body.contains(toast)) {
                document.body.removeChild(toast);
            }
        }, 2000);
    }
}

// 标签页切换功能
function showTab(tabName) {
    // 隐藏所有标签页内容
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active');
    });
    
    // 移除所有按钮的激活状态
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    
    // 显示选中的标签页
    document.getElementById(tabName + '-tab').classList.add('active');
    
    // 激活对应的按钮
    event.target.classList.add('active');
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', () => {
    window.scannerDemo = new QRCodeScanner();
});