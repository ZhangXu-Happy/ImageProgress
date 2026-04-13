// ImageProgress - 去噪功能
(function() {
    'use strict';

    // 去噪工具类
    const DenoiseTool = {
        // 初始化
        init() {
            this.bindEvents();
        },

        // 绑定事件
        bindEvents() {
            const strengthInput = document.getElementById('denoise-strength');
            const strengthVal = document.getElementById('denoise-strength-val');

            // 强度滑块变化
            strengthInput.addEventListener('input', (e) => {
                strengthVal.textContent = e.target.value;
            });

            // 应用去噪按钮
            document.getElementById('btn-apply-denoise').addEventListener('click', () => {
                this.apply();
            });
        },

        // 获取去噪参数
        getParams() {
            return {
                type: document.getElementById('denoise-type').value,
                strength: parseInt(document.getElementById('denoise-strength').value)
            };
        },

        // 设置去噪参数
        setParams(type, strength) {
            document.getElementById('denoise-type').value = type;
            document.getElementById('denoise-strength').value = strength;
            document.getElementById('denoise-strength-val').textContent = strength;
        },

        // 应用去噪
        apply() {
            const state = ImageProgress.getState();
            if (!state.currentImage) return;

            const canvas = ImageProgress.getCanvas();
            const ctx = canvas.getContext('2d');
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const params = this.getParams();

            let processedData;

            switch (params.type) {
                case 'median':
                    processedData = this.medianFilter(imageData, params.strength);
                    break;
                case 'gaussian':
                    processedData = this.gaussianBlur(imageData, params.strength);
                    break;
                case 'mean':
                    processedData = this.meanFilter(imageData, params.strength);
                    break;
            }

            ctx.putImageData(processedData, 0, 0);

            // 创建一个新的Image对象用于后续处理
            const img = new Image();
            img.onload = () => {
                state.currentImage = img;
            };
            img.src = canvas.toDataURL('image/png');

            return canvas;
        },

        // 中值滤波
        medianFilter(imageData, radius) {
            const data = imageData.data;
            const width = imageData.width;
            const height = imageData.height;
            const result = new ImageData(width, height);
            const resultData = result.data;

            for (let y = 0; y < height; y++) {
                for (let x = 0; x < width; x++) {
                    const r = [], g = [], b = [];

                    // 收集邻域像素
                    for (let dy = -radius; dy <= radius; dy++) {
                        for (let dx = -radius; dx <= radius; dx++) {
                            const nx = Math.min(Math.max(x + dx, 0), width - 1);
                            const ny = Math.min(Math.max(y + dy, 0), height - 1);
                            const idx = (ny * width + nx) * 4;
                            r.push(data[idx]);
                            g.push(data[idx + 1]);
                            b.push(data[idx + 2]);
                        }
                    }

                    // 排序并取中值
                    r.sort((a, b) => a - b);
                    g.sort((a, b) => a - b);
                    b.sort((a, b) => a - b);

                    const mid = Math.floor(r.length / 2);
                    const idx = (y * width + x) * 4;
                    resultData[idx] = r[mid];
                    resultData[idx + 1] = g[mid];
                    resultData[idx + 2] = b[mid];
                    resultData[idx + 3] = data[idx + 3];
                }
            }

            return result;
        },

        // 高斯模糊
        gaussianBlur(imageData, radius) {
            const data = imageData.data;
            const width = imageData.width;
            const height = imageData.height;
            const result = new ImageData(width, height);
            const resultData = result.data;

            // 生成高斯核
            const kernel = [];
            const sigma = radius / 2;
            let sum = 0;

            for (let y = -radius; y <= radius; y++) {
                for (let x = -radius; x <= radius; x++) {
                    const val = Math.exp(-(x * x + y * y) / (2 * sigma * sigma));
                    kernel.push(val);
                    sum += val;
                }
            }

            // 归一化
            for (let i = 0; i < kernel.length; i++) {
                kernel[i] /= sum;
            }

            const kernelSize = 2 * radius + 1;

            for (let y = 0; y < height; y++) {
                for (let x = 0; x < width; x++) {
                    let r = 0, g = 0, b = 0;

                    for (let dy = -radius; dy <= radius; dy++) {
                        for (let dx = -radius; dx <= radius; dx++) {
                            const nx = Math.min(Math.max(x + dx, 0), width - 1);
                            const ny = Math.min(Math.max(y + dy, 0), height - 1);
                            const idx = (ny * width + nx) * 4;
                            const kIdx = (dy + radius) * kernelSize + (dx + radius);

                            r += data[idx] * kernel[kIdx];
                            g += data[idx + 1] * kernel[kIdx];
                            b += data[idx + 2] * kernel[kIdx];
                        }
                    }

                    const idx = (y * width + x) * 4;
                    resultData[idx] = r;
                    resultData[idx + 1] = g;
                    resultData[idx + 2] = b;
                    resultData[idx + 3] = data[idx + 3];
                }
            }

            return result;
        },

        // 均值滤波
        meanFilter(imageData, radius) {
            const data = imageData.data;
            const width = imageData.width;
            const height = imageData.height;
            const result = new ImageData(width, height);
            const resultData = result.data;

            const kernelSize = (2 * radius + 1) * (2 * radius + 1);

            for (let y = 0; y < height; y++) {
                for (let x = 0; x < width; x++) {
                    let r = 0, g = 0, b = 0;

                    for (let dy = -radius; dy <= radius; dy++) {
                        for (let dx = -radius; dx <= radius; dx++) {
                            const nx = Math.min(Math.max(x + dx, 0), width - 1);
                            const ny = Math.min(Math.max(y + dy, 0), height - 1);
                            const idx = (ny * width + nx) * 4;
                            r += data[idx];
                            g += data[idx + 1];
                            b += data[idx + 2];
                        }
                    }

                    const idx = (y * width + x) * 4;
                    resultData[idx] = r / kernelSize;
                    resultData[idx + 1] = g / kernelSize;
                    resultData[idx + 2] = b / kernelSize;
                    resultData[idx + 3] = data[idx + 3];
                }
            }

            return result;
        }
    };

    // 暴露去噪工具
    window.DenoiseTool = DenoiseTool;

    // 初始化
    document.addEventListener('DOMContentLoaded', () => {
        DenoiseTool.init();
    });
})();