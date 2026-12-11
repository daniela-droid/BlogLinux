(() => {
  if (!window.matchMedia('(max-width: 768px)').matches) return;

  const viewer = document.querySelector('.visor-pdf');
  const frame = viewer?.querySelector('iframe');
  const pagesContainer = viewer?.querySelector('.pdf-mobile-pages');

  if (!viewer || !frame || !pagesContainer) return;

  const pdfUrl = frame.src;
  frame.removeAttribute('src');

  const version = '3.11.174';
  const cdn = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${version}`;

  const loadPdfJs = () => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `${cdn}/pdf.min.js`;
    script.onload = () => resolve(window.pdfjsLib);
    script.onerror = () => reject(new Error('No se pudo cargar el visor PDF.'));
    document.head.append(script);
  });

  const renderPdf = async () => {
    try {
      const pdfjsLib = await loadPdfJs();
      pdfjsLib.GlobalWorkerOptions.workerSrc = `${cdn}/pdf.worker.min.js`;

      const pdf = await pdfjsLib.getDocument(pdfUrl).promise;
      const pageElements = [];
      const pageItems = new Map();

      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
        const page = await pdf.getPage(pageNumber);
        const baseViewport = page.getViewport({ scale: 1 });
        const pageElement = document.createElement('div');
        pageElement.className = 'pdf-page';
        pageElement.style.setProperty('--page-ratio', `${baseViewport.width} / ${baseViewport.height}`);

        const canvas = document.createElement('canvas');
        pageElement.append(canvas);
        pagesContainer.append(pageElement);
        const pageItem = { page, pageElement, canvas, baseViewport };
        pageElements.push(pageItem);
        pageItems.set(pageElement, pageItem);
      }

      const renderPage = async ({ page, pageElement, canvas, baseViewport }) => {
        const scale = pagesContainer.clientWidth / baseViewport.width;
        const viewport = page.getViewport({ scale });
        const outputScale = Math.min(window.devicePixelRatio || 1, 1.5);
        const context = canvas.getContext('2d');

        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;

        await page.render({
          canvasContext: context,
          viewport,
          transform: outputScale === 1 ? null : [outputScale, 0, 0, outputScale, 0, 0]
        }).promise;

        pageElement.dataset.rendered = 'true';
      };

      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          const item = pageItems.get(entry.target);
          if (!item) return;

          if (entry.isIntersecting && item.pageElement.dataset.rendered !== 'true') {
            renderPage(item).catch((error) => {
              console.error('No se pudo renderizar una página del PDF.', error);
            });
          }
        });
      }, { rootMargin: '800px 0px' });

      pageElements.forEach(({ pageElement }) => observer.observe(pageElement));
      viewer.classList.add('pdf-js-ready');
    } catch (error) {
      frame.src = pdfUrl;
      console.error('No se pudo mostrar el PDF en el visor móvil.', error);
    }
  };

  renderPdf();
})();
