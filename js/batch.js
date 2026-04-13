// ImageProgress - 批处理功能
(function() {
    'use strict';

    // 批处理工具类
    const BatchTool = {
        // 批处理文件列表
        files: [],

        // 当前处理索引
        currentIndex: -1,

        // 处理状态
        isProcessing: false,

        // 初始化
        init() {
            this.bindEvents();
        },

        // 绑定事件
        bindEvents() {
            // 批量导入图像按钮
            document.getElementById('btn-batch-import').addEventListener('click', () => {
                document.getElementById('batch-file-input').click();
            });

            document.getElementById('batch-file-input').addEventListener('change', (e) => {
                this.addFiles(e.target.files);
            });

            // 开始批处理按钮
            document.getElementById('btn-batch-process').addEventListener('click', () => {
                this.startBatchProcess();
            });

            // 导出全部按钮
            document.getElementById('btn-batch-export').addEventListener('click', () => {
                this.exportAll();
            });
        },

        // 添加文件
        addFiles(fileList) {
            if (!fileList || fileList.length === 0) return;

            for (let i = 0; i < fileList.length; i++) {
                const file = fileList[i];
                if (file.type.startsWith('image/')) {
                    this.files.push({
                        file: file,
                        name: file.name,
                        status: 'pending',
                        dataUrl: null,
                        processed: false
                    });
                }
            }

            this.renderFileList();
        },

        // 渲染文件列表
        renderFileList() {
            const listEl = document.getElementById('batch-list');

            if (this.files.length === 0) {
                listEl.innerHTML = '<p class="empty-hint">未导入图像</p>';
                return;
            }

            let html = '';
            this.files.forEach((item, index) => {
                html += `
                    <div class="batch-item" data-index="${index}">
                        <span class="filename" title="${item.name}">${item.name}</span>
                        <span class="status ${item.status}">${this.getStatusText(item.status)}</span>
                        <button class="remove-btn" onclick="BatchTool.removeFile(${index})">删除</button>
                    </div>
                `;
            });

            listEl.innerHTML = html;
        },

        // 获取状态文本
        getStatusText(status) {
            switch (status) {
                case 'pending': return '待处理';
                case 'processing': return '处理中';
                case 'done': return '已完成';
                case 'error': return '错误';
                default: return '未知';
            }
        },

        // 删除文件
        removeFile(index) {
            this.files.splice(index, 1);
            this.renderFileList();
        },

        // 清空文件列表
        clearFiles() {
            this.files = [];
            this.renderFileList();
        },

        // 开始批处理
        async startBatchProcess() {
            if (this.files.length === 0 || this.isProcessing) return;

            const useSameCrop = document.getElementById('batch-same-crop').checked;
            const useSameDenoise = document.getElementById('batch-same-denoise').checked;

            // 获取当前设置的参数
            let cropRect = null;
            let denoiseParams = null;

            if (useSameCrop) {
                const state = ImageProgress.getState();
                cropRect = {
                    x: parseInt(document.getElementById('crop-x').value) || 0,
                    y: parseInt(document.getElementById('crop-y').value) || 0,
                    width: parseInt(document.getElementById('crop-width').value) || state.imageWidth,
                    height: parseInt(document.getElementById('crop-height').value) || state.imageHeight
                };
            }

            if (useSameDenoise) {
                denoiseParams = {
                    type: document.getElementById('denoise-type').value,
                    strength: parseInt(document.getElementById('denoise-strength').value)
                };
            }

            this.isProcessing = true;

            for (let i = 0; i < this.files.length; i++) {
                const item = this.files[i];
                if (item.status === 'done') continue;

                item.status = 'processing';
                this.renderFileList();

                try {
                    // 加载图像
                    const dataUrl = await this.loadImage(item.file);
                    const img = await this.loadImageElement(dataUrl);

                    // 创建canvas处理
                    const canvas = document.createElement('canvas');
                    canvas.width = img.width;
                    canvas.height = img.height;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0);

                    // 应用裁切
                    if (useSameCrop && cropRect) {
                        const tempCanvas = document.createElement('canvas');
                        tempCanvas.width = cropRect.width;
                        tempCanvas.height = cropRect.height;
                        const tempCtx = tempCanvas.getContext('2d');

                        tempCtx.drawImage(
                            canvas,
                            cropRect.x, cropRect.y, cropRect.width, cropRect.height,
                            0, 0, cropRect.width, cropRect.height
                        );

                        canvas.width = cropRect.width;
                        canvas.height = cropRect.height;
                        ctx.drawImage(tempCanvas, 0, 0);
                    }

                    // 应用去噪
                    if (useSameDenoise && denoiseParams) {
                        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                        let processedData;

                        switch (denoiseParams.type) {
                            case 'median':
                                processedData = DenoiseTool.medianFilter(imageData, denoiseParams.strength);
                                break;
                            case 'gaussian':
                                processedData = DenoiseTool.gaussianBlur(imageData, denoiseParams.strength);
                                break;
                            case 'mean':
                                processedData = DenoiseTool.meanFilter(imageData, denoiseParams.strength);
                                break;
                        }

                        ctx.putImageData(processedData, 0, 0);
                    }

                    item.dataUrl = canvas.toDataURL('image/png');
                    item.status = 'done';
                } catch (error) {
                    console.error('处理失败:', error);
                    item.status = 'error';
                }

                this.renderFileList();

                // 延迟一下，避免阻塞UI
                await new Promise(resolve => setTimeout(resolve, 100));
            }

            this.isProcessing = false;
        },

        // ��载图像为DataURL
        loadImage(file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = (e) => resolve(e.target.result);
                reader.onerror = reject;
                reader.readAsDataURL(file);
            });
        },

        // 加载Image对象
        loadImageElement(dataUrl) {
            return new Promise((resolve, reject) => {
                const img = new Image();
                img.onload = () => resolve(img);
                img.onerror = reject;
                img.src = dataUrl;
            });
        },

        // 导出全部
        exportAll() {
            const doneFiles = this.files.filter(f => f.status === 'done' && f.dataUrl);

            if (doneFiles.length === 0) {
                alert('没有可导出的图像');
                return;
            }

            // 逐个下载
            doneFiles.forEach((item, index) => {
                setTimeout(() => {
                    const link = document.createElement('a');
                    link.download = 'processed_' + item.name;
                    link.href = item.dataUrl;
                    link.click();
                }, index * 500);
            });
        },

        // 获取文件列表
        getFiles() {
            return this.files;
        },

        // 获取已处理的文件
        getProcessedFiles() {
            return this.files.filter(f => f.status === 'done' && f.dataUrl);
        },

        // 设置是否使用相同的裁切参数
        setSameCrop(enabled) {
            document.getElementById('batch-same-crop').checked = enabled;
        },

        // 设置是否使用相同的去噪参数
        setSameDenoise(enabled) {
            document.getElementById('batch-same-denoise').checked = enabled;
        }
    };

    // 暴露批处理工具
    window.BatchTool = BatchTool;

    // 初始化
    document.addEventListener('DOMContentLoaded', () => {
        BatchTool.init();
    });
})();