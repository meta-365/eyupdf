import * as pdfjsLib from './pdf.mjs';
      import { EventBus, PDFViewer, PDFLinkService } from './pdf_viewer.mjs';

      pdfjsLib.GlobalWorkerOptions.workerSrc = './pdf.worker.mjs';

      const eventBus = new EventBus();
      const linkService = new PDFLinkService({ eventBus });

      const pdfViewer = new PDFViewer({
        container: document.getElementById('viewerContainer'),
        viewer: document.getElementById('viewer'),
        eventBus,
        linkService,
        annotationEditorMode: 1,
        enableScripting: true,
        renderer: 'canvas',
      });

      linkService.setViewer(pdfViewer);

      let pdfDocument = null;
      let currentScale = 1.0;

      // Listen for messages from parent window
      window.addEventListener('message', async (event) => {
        console.log('Sign viewer received message:', event.data.type);

        if (event.data.type === 'loadPDF') {
          console.log(
            'Loading PDF, data size:',
            event.data.data?.byteLength || event.data.data?.length
          );
          const { data } = event.data;
          loadPDF(data);
        } else if (event.data.type === 'save') {
          console.log('Save requested');
          // Save the PDF with annotations
          const data = await pdfDocument.saveDocument();
          if (data) {
            console.log('Sending PDF data back, size:', data.byteLength);
            window.parent.postMessage(
              {
                type: 'downloadPDF',
                data: Array.from(data),
              },
              '*'
            );
          }
        }
      });

      async function loadPDF(data) {
        try {
          console.log('loadPDF called');
          const loadingTask = pdfjsLib.getDocument({ data });
          pdfDocument = await loadingTask.promise;
          console.log('PDF document loaded, pages:', pdfDocument.numPages);

          pdfViewer.setDocument(pdfDocument);
          linkService.setDocument(pdfDocument);
          pdfViewer.currentScaleValue = 'page-width';

          document.getElementById('numPages').textContent =
            pdfDocument.numPages;
          document.getElementById('pageNumber').max = pdfDocument.numPages;

          console.log('Notifying parent: pdfLoaded');
          // Notify parent that PDF is loaded
          window.parent.postMessage(
            { type: 'pdfLoaded', numPages: pdfDocument.numPages },
            '*'
          );
        } catch (error) {
          console.error('Error loading PDF:', error);
          window.parent.postMessage(
            { type: 'error', message: error.message },
            '*'
          );
        }
      }

      // Navigation controls
      document.getElementById('previousPage').addEventListener('click', () => {
        if (pdfViewer.currentPageNumber > 1) {
          pdfViewer.currentPageNumber--;
        }
      });

      document.getElementById('nextPage').addEventListener('click', () => {
        if (pdfViewer.currentPageNumber < pdfDocument?.numPages) {
          pdfViewer.currentPageNumber++;
        }
      });

      document.getElementById('pageNumber').addEventListener('change', (e) => {
        const pageNum = parseInt(e.target.value);
        if (pageNum >= 1 && pageNum <= pdfDocument?.numPages) {
          pdfViewer.currentPageNumber = pageNum;
        }
      });

      // Zoom controls
      document.getElementById('zoomIn').addEventListener('click', () => {
        currentScale = Math.min(currentScale + 0.1, 3.0);
        pdfViewer.currentScale = currentScale;
        document.getElementById('scaleSelect').value = currentScale.toFixed(2);
      });

      document.getElementById('zoomOut').addEventListener('click', () => {
        currentScale = Math.max(currentScale - 0.1, 0.1);
        pdfViewer.currentScale = currentScale;
        document.getElementById('scaleSelect').value = currentScale.toFixed(2);
      });

      document.getElementById('scaleSelect').addEventListener('change', (e) => {
        const value = e.target.value;
        if (
          value === 'auto' ||
          value === 'page-fit' ||
          value === 'page-width'
        ) {
          pdfViewer.currentScaleValue = value;
        } else {
          currentScale = parseFloat(value);
          pdfViewer.currentScale = currentScale;
        }
      });

      // Annotation Editor Mode buttons
      // AnnotationEditorType values from PDF.js:
      // DISABLE: -1, NONE: 0, FREETEXT: 3, HIGHLIGHT: 9, STAMP: 13, INK: 15
      const editorButtons = {
        editorInk: 15, // INK - for drawing/signing
        editorFreeText: 3, // FREETEXT - for text
        editorStamp: 13, // STAMP - for images
        editorNone: -1, // DISABLE editing
      };

      Object.entries(editorButtons).forEach(([buttonId, mode]) => {
        const button = document.getElementById(buttonId);
        if (!button) return;

        button.addEventListener('click', () => {
          console.log('Setting annotation editor mode to:', mode);

          // Set the annotation editor mode
          if (pdfViewer) {
            pdfViewer.annotationEditorMode = mode;
          }

          // Update active state
          document.querySelectorAll('.editor-button').forEach((btn) => {
            btn.classList.remove('active');
          });
          if (mode !== -1 && mode !== 0) {
            button.classList.add('active');
          }
        });
      });

      // Update page number display when page changes
      eventBus.on('pagechanging', (evt) => {
        document.getElementById('pageNumber').value = evt.pageNumber;
        document.getElementById('previousPage').disabled = evt.pageNumber <= 1;
        document.getElementById('nextPage').disabled =
          evt.pageNumber >= pdfDocument?.numPages;
      });

      // Notify parent that viewer is ready
      console.log('Sign viewer initialized, notifying parent: viewerReady');
      window.parent.postMessage({ type: 'viewerReady' }, '*');
