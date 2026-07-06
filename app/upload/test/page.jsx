"use client";

import { parseExcelFile } from "@/lib/upload-sheet";
const UploadPage = () => {
  return (
    <div>
        <h1>Upload Page</h1>
        <input type="file"
        onChange={ async (e) => {
            const file = e.target.files[0];
            if (file) {
                try {
                    const data = await parseExcelFile(file);
                    console.log("Parsed Data:", data);
                } catch (error) {
                    console.error("Error parsing Excel file:", error);
                }
            }
        }}
        />

    </div>
    );
};

export default UploadPage;