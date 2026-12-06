import * as pdfjsLib from './pdf.mjs';
      import {
        EventBus,
        PDFViewer,
        PDFLinkService,
        PDFScriptingManager,
      } from './pdf_viewer.mjs';

      pdfjsLib.GlobalWorkerOptions.workerSrc = './pdf.worker.mjs';

      const eventBus = new EventBus();
      const linkService = new PDFLinkService({ eventBus });

      // Create scripting manager for XFA forms with JavaScript
      const scriptingManager = new PDFScriptingManager({
        eventBus,
        // Use the packaged sandbox for PDF.js JavaScript (required for XFA)
        sandboxBundleSrc: './pdf.sandbox.mjs',
        docProperties: async (pdfDocument) => {
          // Minimal doc properties are fine; XFA scripts mostly need field objects
          return {
            title: '',
            author: '',
            subject: '',
            keywords: '',
            creator: '',
            producer: '',
            creationDate: null,
            modDate: null,
          };
        },
      });

      const pdfViewer = new PDFViewer({
        container: document.getElementById('viewerContainer'),
        viewer: document.getElementById('viewer'),
        eventBus,
        linkService,
        scriptingManager,
        renderer: 'canvas',
      });

      linkService.setViewer(pdfViewer);
      scriptingManager.setViewer(pdfViewer);

      let pdfDocument = null;
      let currentScale = 1.0;

      // Listen for messages from parent window
      window.addEventListener('message', async (event) => {
        if (event.data.type === 'loadPDF') {
          const { data } = event.data;
          loadPDF(data);
        } else if (event.data.type === 'getData') {
          const pdfData = await getPDFData();
          window.parent.postMessage({ type: 'pdfData', data: pdfData }, '*');
        }
      });

      async function loadPDF(data) {
        try {
          const loadingTask = pdfjsLib.getDocument({
            data,
            enableXfa: true,
          });
          pdfDocument = await loadingTask.promise;
          // Wire scripting to the loaded document so XFA/JS executes
          await scriptingManager.setDocument(pdfDocument);
          pdfViewer.setDocument(pdfDocument);
          linkService.setDocument(pdfDocument);

          document.getElementById('numPages').textContent =
            pdfDocument.numPages;
          document.getElementById('pageNumber').max = pdfDocument.numPages;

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

      async function getPDFData() {
        if (!pdfDocument) return null;

        // Check if this is an XFA form
        if (pdfDocument.isPureXfa) {
          console.warn(
            'Pure XFA form detected - saving with filled data is not supported'
          );
          window.parent.postMessage(
            {
              type: 'error',
              message:
                'XFA forms cannot be saved with filled data. Please print to PDF instead.',
            },
            '*'
          );
          return null;
        }

        try {
          // For AcroForms, saveDocument() should work
          const data = await pdfDocument.saveDocument();
          return data;
        } catch (error) {
          console.error('Error saving PDF document:', error);
          window.parent.postMessage(
            {
              type: 'error',
              message:
                'Failed to save PDF. This may be an XFA form or protected PDF.',
            },
            '*'
          );
          return null;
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

      // Print button - trigger browser print
      document.getElementById('print').addEventListener('click', () => {
        if (!pdfDocument) return;
        window.print();
      });

      // Download button
      document
        .getElementById('download')
        .addEventListener('click', async () => {
          const data = await getPDFData();
          if (data) {
            window.parent.postMessage(
              { type: 'downloadPDF', data: Array.from(data) },
              '*'
            );
          }
        });

      // Update page number display when page changes
      eventBus.on('pagechanging', (evt) => {
        document.getElementById('pageNumber').value = evt.pageNumber;
        document.getElementById('previousPage').disabled = evt.pageNumber <= 1;
        document.getElementById('nextPage').disabled =
          evt.pageNumber >= pdfDocument?.numPages;
      });

      // Notify parent that viewer is ready
      window.parent.postMessage({ type: 'viewerReady' }, '*');
