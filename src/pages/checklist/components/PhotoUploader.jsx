import { useRef, useState } from "react"
import { Images, Camera, UploadCloud, X, Loader2, AlertCircle } from "lucide-react"
import { uploadObservationPhoto } from "../utils/observations"

// Lets the admin attach photos to an observation three ways: pick from the
// device gallery, take a photo with the camera, or browse/upload any file.
export default function PhotoUploader({ photos, onChange, maxPhotos = 10 }) {
    const galleryInputRef = useRef(null)
    const cameraInputRef = useRef(null)
    const uploadInputRef = useRef(null)
    const [uploadingCount, setUploadingCount] = useState(0)
    const [errorMsg, setErrorMsg] = useState("")

    const isAtLimit = photos.length >= maxPhotos

    const processFiles = async (fileList) => {
        if (!fileList || fileList.length === 0) return
        setErrorMsg("")

        const files = Array.from(fileList).slice(0, Math.max(0, maxPhotos - photos.length))
        if (files.length === 0) {
            setErrorMsg(`Maximum of ${maxPhotos} photos reached.`)
            return
        }

        setUploadingCount(files.length)
        try {
            const uploaded = []
            for (const file of files) {
                try {
                    const res = await uploadObservationPhoto(file)
                    uploaded.push(res)
                } catch (err) {
                    setErrorMsg(err.message || `Failed to upload "${file.name}".`)
                }
            }
            if (uploaded.length > 0) onChange([...photos, ...uploaded])
        } finally {
            setUploadingCount(0)
        }
    }

    const handleInputChange = (e) => {
        processFiles(e.target.files)
        e.target.value = ""
    }

    const handleRemove = (index) => onChange(photos.filter((_, i) => i !== index))

    return (
        <div>
            <div className="flex items-center gap-2 flex-wrap mb-3">
                <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    disabled={isAtLimit || uploadingCount > 0}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wide border border-gray-200 text-gray-600 hover:border-[#991B1B] hover:text-[#991B1B] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    <Images className="h-3.5 w-3.5" />
                    Gallery
                </button>
                <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    disabled={isAtLimit || uploadingCount > 0}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wide border border-gray-200 text-gray-600 hover:border-[#991B1B] hover:text-[#991B1B] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    <Camera className="h-3.5 w-3.5" />
                    Camera
                </button>
                <button
                    type="button"
                    onClick={() => uploadInputRef.current?.click()}
                    disabled={isAtLimit || uploadingCount > 0}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wide border border-gray-200 text-gray-600 hover:border-[#991B1B] hover:text-[#991B1B] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    <UploadCloud className="h-3.5 w-3.5" />
                    Upload
                </button>

                {uploadingCount > 0 && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#991B1B]">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Uploading {uploadingCount} photo{uploadingCount > 1 ? "s" : ""}...
                    </span>
                )}

                <span className="text-[11px] text-gray-400 ml-auto">{photos.length}/{maxPhotos}</span>
            </div>

            {/* Gallery: standard picker, no camera capture forced */}
            <input
                ref={galleryInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/jpg"
                multiple
                className="hidden"
                onChange={handleInputChange}
            />
            {/* Camera: capture attribute opens the device camera directly on mobile */}
            <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={handleInputChange}
            />
            {/* Upload: browse any file from device storage */}
            <input
                ref={uploadInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/jpg"
                multiple
                className="hidden"
                onChange={handleInputChange}
            />

            {errorMsg && (
                <div className="flex items-center gap-2 text-xs text-red-700 bg-red-50 border border-red-100 rounded-lg px-3 py-2 mb-3">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {errorMsg}
                </div>
            )}

            {photos.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {photos.map((photo, index) => (
                        <div
                            key={index}
                            className="relative aspect-square rounded-lg overflow-hidden border border-gray-200 bg-gray-50 group"
                        >
                            <img
                                src={photo.url}
                                alt={photo.file_name || `Photo ${index + 1}`}
                                className="w-full h-full object-cover"
                            />
                            <button
                                type="button"
                                onClick={() => handleRemove(index)}
                                className="absolute top-1 right-1 h-5 w-5 rounded-full bg-black/70 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                                title="Remove photo"
                            >
                                <X className="h-3 w-3" />
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}
