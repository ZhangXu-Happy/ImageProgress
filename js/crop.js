// ImageProgress - 裁切功能
(function() {
    'use strict';

    // 裁切工具类
    const CropTool = {
        // 当前裁切区域
        cropRect: null,

        // 是否处于裁切模式
        isActive: false,

        // 初始化
        init() {
            this.bindEvents();
        },

        // 绑定事件
        bindEvents() {
            const overlay = document.getElementById('crop-overlay');
            const selection = document.querySelector('.crop-selection');

            // 鼠标事件用于拖拽和调整大小
            selection.addEventListener('mousedown', this.onDragStart.bind(this));

            // 调整大小手柄
            document.querySelectorAll('.resize-handle').forEach(handle => {
                handle.addEventListener('mousedown', this.onResizeStart.bind(this));
            });
        },

        // 开始拖拽
        onDragStart(e) {
            if (e.target.classList.contains('resize-handle')) return;

            this.isDragging = true;
            this.dragStartX = e.clientX;
            this.dragStartY = e.clientY;
            this.startRect = { ...ImageProgress.getState().cropRect };

            document.addEventListener('mousemove', this.onDrag.bind(this));
            document.addEventListener('mouseup', this.onDragEnd.bind(this));

            e.preventDefault();
        },

        // 拖拽中
        onDrag(e) {
            if (!this.isDragging || !this.startRect) return;

            const state = ImageProgress.getState();
            const dx = e.clientX - this.dragStartX;
            const dy = e.clientY - this.dragStartY;

            let newX = this.startRect.x + dx;
            let newY = this.startRect.y + dy;

            // 边界检查
            newX = Math.max(0, Math.min(newX, state.imageWidth - this.startRect.width));
            newY = Math.max(0, Math.min(newY, state.imageHeight - this.startRect.height));

            state.cropRect.x = Math.round(newX);
            state.cropRect.y = Math.round(newY);

            this.updateOverlay();
            this.updateInputs();
        },

        // 结束拖拽
        onDragEnd() {
            this.isDragging = false;
            document.removeEventListener('mousemove', this.onDrag.bind(this));
            document.removeEventListener('mouseup', this.onDragEnd.bind(this));
        },

        // 开始调整大小
        onResizeStart(e) {
            this.isResizing = true;
            this.resizeHandle = e.target.className.replace('resize-handle ', '');
            this.resizeStartX = e.clientX;
            this.resizeStartY = e.clientY;
            this.startRect = { ...ImageProgress.getState().cropRect };

            document.addEventListener('mousemove', this.onResize.bind(this));
            document.addEventListener('mouseup', this.onResizeEnd.bind(this));

            e.preventDefault();
            e.stopPropagation();
        },

        // 调整大小中
        onResize(e) {
            if (!this.isResizing || !this.startRect) return;

            const state = ImageProgress.getState();
            const dx = e.clientX - this.resizeStartX;
            const dy = e.clientY - this.resizeStartY;
            let newRect = { ...this.startRect };

            switch (this.resizeHandle) {
                case 'nw':
                    newRect.width -= dx;
                    newRect.height -= dy;
                    newRect.x += dx;
                    newRect.y += dy;
                    break;
                case 'ne':
                    newRect.width += dx;
                    newRect.height -= dy;
                    newRect.y += dy;
                    break;
                case 'sw':
                    newRect.width -= dx;
                    newRect.height += dy;
                    newRect.x += dx;
                    break;
                case 'se':
                    newRect.width += dx;
                    newRect.height += dy;
                    break;
                case 'n':
                    newRect.height -= dy;
                    newRect.y += dy;
                    break;
                case 's':
                    newRect.height += dy;
                    break;
                case 'w':
                    newRect.width -= dx;
                    newRect.x += dx;
                    break;
                case 'e':
                    newRect.width += dx;
                    break;
            }

            // 最小尺寸限制
            newRect.width = Math.max(10, newRect.width);
            newRect.height = Math.max(10, newRect.height);

            // 边界检查
            newRect.x = Math.max(0, Math.min(newRect.x, state.imageWidth - newRect.width));
            newRect.y = Math.max(0, Math.min(newRect.y, state.imageHeight - newRect.height));
            newRect.width = Math.min(newRect.width, state.imageWidth - newRect.x);
            newRect.height = Math.min(newRect.height, state.imageHeight - newRect.y);

            state.cropRect = newRect;
            this.updateOverlay();
            this.updateInputs();
        },

        // 结束调整大小
        onResizeEnd() {
            this.isResizing = false;
            document.removeEventListener('mousemove', this.onResize.bind(this));
            document.removeEventListener('mouseup', this.onResizeEnd.bind(this));
        },

        // 更新覆盖层显示
        updateOverlay() {
            const state = ImageProgress.getState();
            if (!state.cropRect) return;

            const { x, y, width, height } = state.cropRect;
            const selection = document.querySelector('.crop-selection');

            selection.style.left = x + 'px';
            selection.style.top = y + 'px';
            selection.style.width = width + 'px';
            selection.style.height = height + 'px';
        },

        // 更新输入框
        updateInputs() {
            const state = ImageProgress.getState();
            if (!state.cropRect) return;

            document.getElementById('crop-x').value = Math.round(state.cropRect.x);
            document.getElementById('crop-y').value = Math.round(state.cropRect.y);
            document.getElementById('crop-width').value = Math.round(state.cropRect.width);
            document.getElementById('crop-height').value = Math.round(state.cropRect.height);
        },

        // 启用裁切模式
        enable() {
            const state = ImageProgress.getState();
            if (!state.currentImage) return;

            this.isActive = true;

            // 初始化裁切区域（默认80%）
            const width = Math.floor(state.imageWidth * 0.8);
            const height = Math.floor(state.imageHeight * 0.8);

            state.cropRect = {
                x: Math.floor((state.imageWidth - width) / 2),
                y: Math.floor((state.imageHeight - height) / 2),
                width: width,
                height: height
            };

            // 更新输入框
            document.getElementById('crop-x').value = state.cropRect.x;
            document.getElementById('crop-y').value = state.cropRect.y;
            document.getElementById('crop-width').value = state.cropRect.width;
            document.getElementById('crop-height').value = state.cropRect.height;

            // 显示覆盖层
            const overlay = document.getElementById('crop-overlay');
            overlay.classList.remove('hidden');
            overlay.classList.add('active');

            this.updateOverlay();
        },

        // 禁用裁切模���
        disable() {
            this.isActive = false;
            const overlay = document.getElementById('crop-overlay');
            overlay.classList.add('hidden');
            overlay.classList.remove('active');
        },

        // 从输入框设置裁切区域
        setFromInputs() {
            const state = ImageProgress.getState();
            if (!state.currentImage) return;

            const x = parseInt(document.getElementById('crop-x').value) || 0;
            const y = parseInt(document.getElementById('crop-y').value) || 0;
            const width = parseInt(document.getElementById('crop-width').value) || state.imageWidth;
            const height = parseInt(document.getElementById('crop-height').value) || state.imageHeight;

            state.cropRect = {
                x: Math.max(0, Math.min(x, state.imageWidth - 1)),
                y: Math.max(0, Math.min(y, state.imageHeight - 1)),
                width: Math.min(width, state.imageWidth - x),
                height: Math.min(height, state.imageHeight - y)
            };

            this.updateOverlay();
        },

        // 执行裁切
        apply() {
            const state = ImageProgress.getState();
            if (!state.currentImage || !state.cropRect) return;

            const canvas = ImageProgress.getCanvas();
            const { x, y, width, height } = state.cropRect;

            // 创建临时canvas进行裁切
            const tempCanvas = document.createElement('canvas');
            tempCanvas.width = width;
            tempCanvas.height = height;
            const tempCtx = tempCanvas.getContext('2d');

            tempCtx.drawImage(
                canvas,
                x, y, width, height,
                0, 0, width, height
            );

            // 更新图像
            const img = new Image();
            img.onload = () => {
                state.currentImage = img;
                state.imageWidth = width;
                state.imageHeight = height;
                state.cropRect = null;

                // 更新输入框
                document.getElementById('crop-x').value = 0;
                document.getElementById('crop-y').value = 0;
                document.getElementById('crop-width').value = width;
                document.getElementById('crop-height').value = height;

                ImageProgress.renderImage();
                this.disable();
            };
            img.src = tempCanvas.toDataURL('image/png');

            return tempCanvas;
        },

        // 获取裁切区域
        getCropRect() {
            return this.cropRect;
        },

        // 设置裁切区域
        setCropRect(rect) {
            this.cropRect = rect;
            this.updateOverlay();
        }
    };

    // 绑定主界面的按钮事件
    document.addEventListener('DOMContentLoaded', () => {
        // 切换裁切模式
        document.getElementById('enable-crop').addEventListener('change', (e) => {
            if (e.target.checked) {
                CropTool.enable();
            } else {
                CropTool.disable();
            }
        });

        // 应用裁切按钮
        document.getElementById('btn-apply-crop').addEventListener('click', () => {
            CropTool.setFromInputs();
            CropTool.apply();
        });

        // 输入框变化时更新裁切区域
        ['cropX', 'cropY', 'cropWidth', 'cropHeight'].forEach(id => {
            document.getElementById(id).addEventListener('change', () => {
                CropTool.setFromInputs();
            });
        });
    });

    // 暴露裁切工具
    window.CropTool = CropTool;
})();