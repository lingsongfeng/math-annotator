(() => {
  // Top controls
  const openBtn = document.getElementById('openBtn');

  // Pane A controls
  const paneA = document.getElementById('paneA');
  const prevBtnA = document.getElementById('prevBtnA');
  const nextBtnA = document.getElementById('nextBtnA');
  const pageIndicatorA = document.getElementById('pageIndicatorA');
  const pageImageA = document.getElementById('pageImageA');
  const placeholderA = document.getElementById('placeholderA');
  const canvasA = document.getElementById('canvasA');
  const imageContainerA = document.getElementById('imageContainerA');

  // Pane B controls
  const paneB = document.getElementById('paneB');
  const prevBtnB = document.getElementById('prevBtnB');
  const nextBtnB = document.getElementById('nextBtnB');
  const pageIndicatorB = document.getElementById('pageIndicatorB');
  const pageImageB = document.getElementById('pageImageB');
  const placeholderB = document.getElementById('placeholderB');
  const canvasB = document.getElementById('canvasB');
  const imageContainerB = document.getElementById('imageContainerB');

  // Annotation pane controls
  const paneC = document.getElementById('paneC');
  const confirmBtn = document.getElementById('confirmBtn');
  const annotationList = document.getElementById('annotationList');

  /** @type {string[]} */
  let imageUrls = [];
  let currentIndexA = 0;
  let currentIndexB = 0;
  /** @type {'A'|'B'} */
  let activePane = 'A';

  // Annotation data
  /** @type {Array<{id: string, pane: 'A'|'B', pageIndex: number, x: number, y: number, width: number, height: number}>} */
  let annotations = [];
  let annotationCounter = 0;

  // Canvas drawing state
  let isDrawing = false;
  let startX = 0;
  let startY = 0;
  let currentCanvas = null;
  let currentCtx = null;

  /**
   * Convert canvas coordinates to image pixel coordinates
   * @param {number} canvasX - X coordinate on canvas
   * @param {number} canvasY - Y coordinate on canvas
   * @param {HTMLCanvasElement} canvas - The canvas element
   * @param {HTMLImageElement} img - The image element
   * @returns {{x: number, y: number}} Image pixel coordinates
   */
  function canvasToImageCoords(canvasX, canvasY, canvas, img) {
    if (!img.complete || !canvas.width) return { x: 0, y: 0 };
    
    const imgRect = img.getBoundingClientRect();
    const containerRect = img.parentElement.getBoundingClientRect();
    
    // Calculate image position within container
    const imgTop = imgRect.top - containerRect.top;
    const imgLeft = imgRect.left - containerRect.left;
    
    // Convert canvas coordinates to image coordinates
    const imageX = (canvasX - imgLeft) * (img.naturalWidth / imgRect.width);
    const imageY = (canvasY - imgTop) * (img.naturalHeight / imgRect.height);
    
    console.log('Canvas to Image conversion:', {
      canvasCoords: { x: canvasX, y: canvasY },
      imgRect: { width: imgRect.width, height: imgRect.height },
      imgNatural: { width: img.naturalWidth, height: img.naturalHeight },
      imgOffset: { top: imgTop, left: imgLeft },
      imageCoords: { x: imageX, y: imageY }
    });
    
    return { x: imageX, y: imageY };
  }

  /**
   * Convert image pixel coordinates to canvas coordinates
   * @param {number} imageX - X coordinate in image pixels
   * @param {number} imageY - Y coordinate in image pixels
   * @param {HTMLCanvasElement} canvas - The canvas element
   * @param {HTMLImageElement} img - The image element
   * @returns {{x: number, y: number}} Canvas coordinates
   */
  function imageToCanvasCoords(imageX, imageY, canvas, img) {
    if (!img.complete || !canvas.width) return { x: 0, y: 0 };
    
    const imgRect = img.getBoundingClientRect();
    const containerRect = img.parentElement.getBoundingClientRect();
    
    // Calculate image position within container
    const imgTop = imgRect.top - containerRect.top;
    const imgLeft = imgRect.left - containerRect.left;
    
    // Convert image coordinates to canvas coordinates
    const canvasX = (imageX * imgRect.width / img.naturalWidth) + imgLeft;
    const canvasY = (imageY * imgRect.height / img.naturalHeight) + imgTop;
    
    console.log('Image to Canvas conversion:', {
      imageCoords: { x: imageX, y: imageY },
      imgRect: { width: imgRect.width, height: imgRect.height },
      imgNatural: { width: img.naturalWidth, height: img.naturalHeight },
      imgOffset: { top: imgTop, left: imgLeft },
      canvasCoords: { x: canvasX, y: canvasY }
    });
    
    return { x: canvasX, y: canvasY };
  }

  function setActivePane(paneId) {
    activePane = paneId;
    paneA.classList.toggle('active', paneId === 'A');
    paneB.classList.toggle('active', paneId === 'B');
    paneC.classList.toggle('active', paneId === 'C');
  }

  function updatePaneUI(paneId) {
    const hasImages = imageUrls.length > 0;

    if (paneId === 'A') {
      if (!hasImages) {
        pageImageA.style.display = 'none';
        placeholderA.style.display = 'flex';
        prevBtnA.disabled = true;
        nextBtnA.disabled = true;
        pageIndicatorA.textContent = '— / —';
      } else {
        pageImageA.style.display = 'block';
        placeholderA.style.display = 'none';
        pageImageA.src = imageUrls[currentIndexA];
        prevBtnA.disabled = currentIndexA <= 0;
        nextBtnA.disabled = currentIndexA >= imageUrls.length - 1;
        pageIndicatorA.textContent = `${currentIndexA + 1} / ${imageUrls.length}`;
        updateCanvasSize(canvasA, pageImageA);
        redrawAnnotations('A');
      }
    } else if (paneId === 'B') {
      if (!hasImages) {
        pageImageB.style.display = 'none';
        placeholderB.style.display = 'flex';
        prevBtnB.disabled = true;
        nextBtnB.disabled = true;
        pageIndicatorB.textContent = '— / —';
      } else {
        pageImageB.style.display = 'block';
        placeholderB.style.display = 'none';
        pageImageB.src = imageUrls[currentIndexB];
        prevBtnB.disabled = currentIndexB <= 0;
        nextBtnB.disabled = currentIndexB >= imageUrls.length - 1;
        pageIndicatorB.textContent = `${currentIndexB + 1} / ${imageUrls.length}`;
        updateCanvasSize(canvasB, pageImageB);
        redrawAnnotations('B');
      }
    }
  }

  function updateAllUI() {
    updatePaneUI('A');
    updatePaneUI('B');
    updateAnnotationList();
    updateConfirmButton();
  }

  function updateCanvasSize(canvas, img) {
    if (!img.complete) {
      img.onload = () => {
        updateCanvasSize(canvas, img);
        const paneId = canvas === canvasA ? 'A' : 'B';
        redrawAnnotations(paneId);
      };
      return;
    }
    
    const imgRect = img.getBoundingClientRect();
    const containerRect = img.parentElement.getBoundingClientRect();
    
    // Set canvas size to match image display size
    canvas.width = imgRect.width;
    canvas.height = imgRect.height;
    canvas.style.width = imgRect.width + 'px';
    canvas.style.height = imgRect.height + 'px';
    canvas.style.pointerEvents = 'auto';
    
    // Position canvas to exactly match image position within its container
    canvas.style.position = 'absolute';
    canvas.style.top = (imgRect.top - containerRect.top) + 'px';
    canvas.style.left = (imgRect.left - containerRect.left) + 'px';
    
    // Debug info
    console.log(`Canvas ${canvas.id} positioned:`, {
      imgSize: { width: imgRect.width, height: imgRect.height },
      imgPos: { top: imgRect.top, left: imgRect.left },
      containerPos: { top: containerRect.top, left: containerRect.left },
      canvasPos: { top: canvas.style.top, left: canvas.style.left }
    });

    // Redraw annotations after resizing to keep visible
    const paneId = canvas === canvasA ? 'A' : 'B';
    redrawAnnotations(paneId);
  }

  function redrawAnnotations(paneId) {
    const canvas = paneId === 'A' ? canvasA : canvasB;
    const ctx = canvas.getContext('2d');
    const img = paneId === 'A' ? pageImageA : pageImageB;
    
    if (!img.complete || !canvas.width) return;
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    const paneAnnotations = annotations.filter(a => a.pane === paneId);
    const currentPageIndex = paneId === 'A' ? currentIndexA : currentIndexB;
    const pageAnnotations = paneAnnotations.filter(a => a.pageIndex === currentPageIndex);
    
    pageAnnotations.forEach(annotation => {
      // Convert image pixel coordinates to canvas coordinates for drawing
      const canvasCoords = imageToCanvasCoords(annotation.x, annotation.y, canvas, img);
      const endCanvasCoords = imageToCanvasCoords(
        annotation.x + annotation.width, 
        annotation.y + annotation.height, 
        canvas, 
        img
      );
      
      const x = canvasCoords.x;
      const y = canvasCoords.y;
      const width = endCanvasCoords.x - canvasCoords.x;
      const height = endCanvasCoords.y - canvasCoords.y;
      
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, width, height);
      
      ctx.fillStyle = 'rgba(59, 130, 246, 0.1)';
      ctx.fillRect(x, y, width, height);
    });
  }

  function updateAnnotationList() {
    if (annotations.length === 0) {
      annotationList.innerHTML = '<div class="placeholder">暂无标注</div>';
      return;
    }

    annotationList.innerHTML = annotations.map(annotation => {
      const pageName = imageUrls[annotation.pageIndex] ? 
        imageUrls[annotation.pageIndex].split('/').pop() : 
        `第${annotation.pageIndex + 1}页`;
      
      return `
        <div class="annotation-item">
          <div class="page-info">${annotation.pane === 'A' ? '左列' : '右列'} - ${pageName}</div>
          <div class="coords">图片坐标: x: ${annotation.x.toFixed(1)}, y: ${annotation.y.toFixed(1)}, w: ${annotation.width.toFixed(1)}, h: ${annotation.height.toFixed(1)}</div>
          <div class="actions">
            <button onclick="window.deleteAnnotation('${annotation.id}')">删除</button>
          </div>
        </div>
      `;
    }).join('');
  }

  function updateConfirmButton() {
    confirmBtn.disabled = annotations.length === 0;
  }

  async function handleOpenFolder() {
    try {
      const result = await window.electronAPI.openFolder();
      if (!result || !Array.isArray(result.images) || result.images.length === 0) {
        imageUrls = [];
        currentIndexA = 0;
        currentIndexB = 0;
      } else {
        imageUrls = result.images;
        currentIndexA = 0;
        currentIndexB = 0;
      }
      annotations = [];
      annotationCounter = 0;
      updateAllUI();
    } catch (err) {
      console.error('Failed to open folder:', err);
    }
  }

  function goPrev(paneId) {
    if (paneId === 'A') {
      if (currentIndexA > 0) currentIndexA -= 1;
    } else {
      if (currentIndexB > 0) currentIndexB -= 1;
    }
    updatePaneUI(paneId);
  }

  function goNext(paneId) {
    if (paneId === 'A') {
      if (currentIndexA < imageUrls.length - 1) currentIndexA += 1;
    } else {
      if (currentIndexB < imageUrls.length - 1) currentIndexB += 1;
    }
    updatePaneUI(paneId);
  }

  function startDrawing(e, canvas, paneId) {
    if (!imageUrls.length) return;
    
    isDrawing = true;
    currentCanvas = canvas;
    currentCtx = canvas.getContext('2d');
    
    const rect = canvas.getBoundingClientRect();
    startX = e.clientX - rect.left;
    startY = e.clientY - rect.top;
    
    console.log(`Drawing started at: (${startX}, ${startY}) on canvas ${canvas.id}`);
    
    currentCtx.strokeStyle = '#3b82f6';
    currentCtx.lineWidth = 2;
    currentCtx.setLineDash([5, 5]);
  }

  function draw(e) {
    if (!isDrawing || !currentCanvas || !currentCtx) return;
    
    const rect = currentCanvas.getBoundingClientRect();
    const currentX = e.clientX - rect.left;
    const currentY = e.clientY - rect.top;
    
    // Clear and redraw
    redrawAnnotations(currentCanvas === canvasA ? 'A' : 'B');
    
    // Draw current rectangle
    const width = currentX - startX;
    const height = currentY - startY;
    
    currentCtx.strokeRect(startX, startY, width, height);
    currentCtx.fillStyle = 'rgba(59, 130, 246, 0.1)';
    currentCtx.fillRect(startX, startY, width, height);
  }

  function endDrawing(e) {
    if (!isDrawing || !currentCanvas) return;
    
    const rect = currentCanvas.getBoundingClientRect();
    const endX = e.clientX - rect.left;
    const endY = e.clientY - rect.top;
    
    const x = Math.min(startX, endX);
    const y = Math.min(startY, endY);
    const width = Math.abs(endX - startX);
    const height = Math.abs(endY - startY);
    
    if (width > 10 && height > 10) {
      const paneId = currentCanvas === canvasA ? 'A' : 'B';
      const pageIndex = paneId === 'A' ? currentIndexA : currentIndexB;
      const img = paneId === 'A' ? pageImageA : pageImageB;
      
      // Convert canvas coordinates to image pixel coordinates for storage
      const startImageCoords = canvasToImageCoords(x, y, currentCanvas, img);
      const endImageCoords = canvasToImageCoords(x + width, y + height, currentCanvas, img);
      
      const annotation = {
        id: `annotation-${++annotationCounter}`,
        pane: paneId,
        pageIndex: pageIndex,
        x: startImageCoords.x,
        y: startImageCoords.y,
        width: endImageCoords.x - startImageCoords.x,
        height: endImageCoords.y - startImageCoords.y
      };
      
      annotations.push(annotation);
      updateAnnotationList();
      updateConfirmButton();
      redrawAnnotations(paneId);
    }
    
    isDrawing = false;
    currentCanvas = null;
    currentCtx = null;
  }

  function deleteAnnotation(id) {
    const index = annotations.findIndex(a => a.id === id);
    if (index !== -1) {
      const annotation = annotations[index];
      annotations.splice(index, 1);
      updateAnnotationList();
      updateConfirmButton();
      redrawAnnotations(annotation.pane);
    }
  }

  /**
   * Clear all annotations and reset the annotation counter
   */
  function clearAnnotations() {
    annotations = [];
    annotationCounter = 0;
    
    // Update UI
    updateAnnotationList();
    updateConfirmButton();
    
    // Clear canvas drawings
    redrawAnnotations('A');
    redrawAnnotations('B');
    
    console.log('All annotations cleared');
  }

  async function saveAnnotations() {
    if (annotations.length === 0) return;
    
    try {
      const timestamp = Date.now();
      const filename = `annotation-${timestamp}.json`;
      
      const data = {
        timestamp: timestamp,
        folder: imageUrls.length > 0 ? imageUrls[0].split('/').slice(0, -1).join('/') : '',
        totalPages: imageUrls.length,
        annotations: annotations
      };
      
      await window.electronAPI.saveAnnotations(filename, JSON.stringify(data, null, 2));
      alert(`标注已保存为 ${filename}`);
      
      // 保存成功后清空标注信息
      clearAnnotations();
    } catch (err) {
      console.error('Failed to save annotations:', err);
      alert('保存失败: ' + err.message);
    }
  }

  function refreshCanvasPositions() {
    if (imageUrls.length > 0) {
      updateCanvasSize(canvasA, pageImageA);
      updateCanvasSize(canvasB, pageImageB);
      redrawAnnotations('A');
      redrawAnnotations('B');
    }
  }

  // Event wiring
  openBtn.addEventListener('click', handleOpenFolder);

  prevBtnA.addEventListener('click', () => goPrev('A'));
  nextBtnA.addEventListener('click', () => goNext('A'));

  prevBtnB.addEventListener('click', () => goPrev('B'));
  nextBtnB.addEventListener('click', () => goNext('B'));

  confirmBtn.addEventListener('click', saveAnnotations);

  // Activate pane on click/focus
  paneA.addEventListener('click', () => setActivePane('A'));
  paneB.addEventListener('click', () => setActivePane('B'));
  paneC.addEventListener('click', () => setActivePane('C'));
  paneA.addEventListener('focus', () => setActivePane('A'));
  paneB.addEventListener('focus', () => setActivePane('B'));
  paneC.addEventListener('focus', () => setActivePane('C'));

  // Canvas drawing events
  canvasA.addEventListener('mousedown', (e) => startDrawing(e, canvasA, 'A'));
  canvasA.addEventListener('mousemove', draw);
  canvasA.addEventListener('mouseup', endDrawing);

  canvasB.addEventListener('mousedown', (e) => startDrawing(e, canvasB, 'B'));
  canvasB.addEventListener('mousemove', draw);
  canvasB.addEventListener('mouseup', endDrawing);

  // Window resize handling
  window.addEventListener('resize', () => {
    // Debounce resize events
    clearTimeout(window.resizeTimeout);
    window.resizeTimeout = setTimeout(refreshCanvasPositions, 100);
  });

  // Keyboard shortcuts: ←/→ and ↑/↓ control the active pane
  window.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'o') {
      handleOpenFolder();
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      saveAnnotations();
      return;
    }
    if (e.key === 'F12') {
      // F12 is handled by main process, but we can also handle it here as fallback
      return;
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      goPrev(activePane);
      return;
    }
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      goNext(activePane);
      return;
    }
  });

  // From app menu
  const unsubscribe = window.electronAPI.onMenuOpenFolder(() => {
    handleOpenFolder();
  });

  // Expose delete function globally for HTML onclick
  window.deleteAnnotation = deleteAnnotation;

  // Initial state
  setActivePane('A');
  updateAllUI();
})(); 