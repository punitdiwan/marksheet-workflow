const fs = require('fs');
const path = require('path');
const axios = require('axios');
const FormData = require('form-data');
const { PDFDocument, rgb, StandardFonts } = require('pdf-lib');
require('dotenv').config({ path: '../.env' });
const JOB_URL = process.env.JOB_URL;
const school = process.env.SCHOOL_ID;
const batchId = process.env.BATCH_ID;
const uid = process.env.JOB_ID;
const generate_pdf = process.env.GENERATE_PDF;

(async () => {

    const now = Date.now();
    let filename = `${batchId}_${uid}.pdf`
    console.log("now", now);
    if (generate_pdf == 'true') {
        filename = `${batchId}_${uid}.pdf`
    } else {
        filename = `${batchId}_${uid}.zip`
    }
    if (generate_pdf == 'true') {
        const { default: PDFMerger } = await import('pdf-merger-js');  // Correct way to import in ESM
        const merger = new PDFMerger();  // Now we can create an instance

        const docxDirectory = path.resolve(__dirname);
        const files = fs.readdirSync(docxDirectory);  // Now fs is available
        const pdfFiles = files.filter(file => file.endsWith('.pdf'));

        // Add the filtered PDF files to the merger
        for (const file of pdfFiles) {
            await merger.add(path.join(docxDirectory, file));  // Use the full path for each file
        }

        // Set metadata
        await merger.setMetadata({
            producer: "pdf-merger-js based script",
            author: "John Doe",
            creator: "John Doe",
            title: "Student Marksheet"
        });

        // Save the merged PDF
        const mergedPdfPath = 'merged.pdf';
        await merger.save(mergedPdfPath);

        if (process.env.IS_DUPLICATE === 'true') {
            const pdfDoc = await PDFDocument.load(fs.readFileSync(mergedPdfPath));
            const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
            const chipW = 72;
            const chipH = 18;
            for (const page of pdfDoc.getPages()) {
                const { width, height } = page.getSize();
                const x = width - chipW - 29;
                const y = height - chipH - 174;
                page.drawRectangle({
                    x,
                    y,
                    width: chipW,
                    height: chipH,
                    color: rgb(254 / 255, 243 / 255, 199 / 255),
                    borderColor: rgb(217 / 255, 119 / 255, 6 / 255),
                    borderWidth: 1,
                });
                const text = 'DUPLICATE';
                const textSize = 9;
                const textWidth = font.widthOfTextAtSize(text, textSize);
                page.drawText(text, {
                    x: x + (chipW - textWidth) / 2,
                    y: y + (chipH - textSize) / 2 + 1.5,
                    size: textSize,
                    font,
                    color: rgb(180 / 255, 83 / 255, 9 / 255),
                });
            }
            fs.writeFileSync(mergedPdfPath, await pdfDoc.save());
        }
    }
    const key = `templates/marksheets/${school}/result/${filename}`;

    const jobHistoryData = {
        _school: school,
        table: "job_history",
        _uid: uid,
        payload: {
            status: true,
            file_path: key  // Assuming file_path is returned from the first API call
        }
    };
    const updateResponse = await axios.post(JOB_URL, jobHistoryData, {
        headers: {
            'Content-Type': 'application/json',  // Make sure the content type is application/json for API update
        }
    });
    console.log('Job history updated:', updateResponse.data);
})();