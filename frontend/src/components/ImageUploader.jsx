import { useEffect, useMemo, useState } from 'react';

export default function ImageUploader({ label = 'Thêm ảnh', multiple = false, onChange }) {
  const [previewUrls, setPreviewUrls] = useState([]);
  const [files, setFiles] = useState([]);

  useEffect(() => {
    return () => {
      previewUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [previewUrls]);

  const handleFileChange = (event) => {
    const selectedFiles = Array.from(event.target.files || []);
    setFiles(selectedFiles);

    previewUrls.forEach((url) => URL.revokeObjectURL(url));
    const nextPreviews = selectedFiles.map((file) => URL.createObjectURL(file));
    setPreviewUrls(nextPreviews);

    if (onChange) onChange(selectedFiles);
  };

  const primaryPreview = useMemo(() => previewUrls[0] || '', [previewUrls]);

  return (
    <div className="image-uploader">
      <label className="image-uploader__label">
        <span>{label}</span>
        <input
          type="file"
          accept="image/*"
          multiple={multiple}
          onChange={handleFileChange}
        />
      </label>

      {primaryPreview ? (
        <div className="image-uploader__preview-grid">
          {previewUrls.map((url, index) => (
            <figure key={url} className="image-uploader__preview-card">
              <img src={url} alt={`preview-${index + 1}`} />
            </figure>
          ))}
        </div>
      ) : null}

      {files.length ? (
        <div className="image-uploader__meta">
          {files.length} ảnh đã chọn
        </div>
      ) : null}
    </div>
  );
}
