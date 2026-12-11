import { useEffect, useState } from "react"
import { X, Download, ZoomIn, ZoomOut, RotateCw } from "lucide-react"

export default function ImagePreviewModal({
    isOpen,
    onClose,
    imageUrl,
    title = "Image Preview",
    subtitle,
    badge,
}) {
    const [scale, setScale] = useState(1)
    const [rotation, setRotation] = useState(0)
    const [isImgLoaded, setIsImgLoaded] = useState(false)

    useEffect(() => {
        if (!isOpen) return
        const handleKeyDown = (e) => {
            if (e.key === "Escape") onClose()
        }
        document.body.style.overflow = "hidden"
        window.addEventListener("keydown", handleKeyDown)
        return () => {
            document.body.style.overflow = "unset"
            window.removeEventListener("keydown", handleKeyDown)
        }
    }, [isOpen, onClose])

    if (!isOpen || !imageUrl) return null

    const handleZoomIn = (e) => {
        e.stopPropagation()
        setScale((prev) => Math.min(prev + 0.25, 3))
    }

    const handleZoomOut = (e) => {
        e.stopPropagation()
        setScale((prev) => Math.max(prev - 0.25, 0.5))
    }

    const handleRotate = (e) => {
        e.stopPropagation()
        setRotation((prev) => (prev + 90) % 360)
    }

    const handleDownload = (e) => {
        e.stopPropagation()
        const link = document.createElement("a")
        link.href = imageUrl
        link.download = `${title.toLowerCase().replace(/[^a-z0-9]/g, "_") || "photo"}.jpg`
        link.target = "_blank"
        link.rel = "noopener noreferrer"
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
    }

    return (
        <div
            className="fixed inset-0 z-[99999] bg-slate-900/90 backdrop-blur-md flex flex-col items-center justify-between p-4"
            onClick={onClose}
        >
            {/* Top Header Bar */}
            <div
                className="w-full max-w-[1000px] flex items-center justify-between gap-3 px-4 py-2.5 bg-slate-800/85 rounded-xl border border-white/10 shadow-2xl text-white shrink-0"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center gap-2.5 min-w-0">
                    {badge && (
                        <span
                            className="text-[0.72rem] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border border-white/10 whitespace-nowrap"
                            style={{
                                background: badge.bg || "rgba(2, 132, 199, 0.2)",
                                color: badge.color || "#38bdf8",
                            }}
                        >
                            {badge.text}
                        </span>
                    )}
                    <div className="min-w-0">
                        <h3 className="text-[0.98rem] font-bold m-0 truncate text-slate-50">{title}</h3>
                        {subtitle && <p className="text-[0.76rem] mt-0.5 text-slate-400 truncate">{subtitle}</p>}
                    </div>
                </div>

                {/* Toolbar Controls */}
                <div className="flex items-center gap-1.5">
                    <button
                        type="button"
                        onClick={handleZoomIn}
                        title="Zoom In"
                        className="bg-white/10 hover:bg-white/20 rounded-lg p-1.5 text-slate-50 flex items-center justify-center transition-colors"
                    >
                        <ZoomIn size={16} />
                    </button>
                    <button
                        type="button"
                        onClick={handleZoomOut}
                        title="Zoom Out"
                        className="bg-white/10 hover:bg-white/20 rounded-lg p-1.5 text-slate-50 flex items-center justify-center transition-colors"
                    >
                        <ZoomOut size={16} />
                    </button>
                    <button
                        type="button"
                        onClick={handleRotate}
                        title="Rotate Clockwise"
                        className="bg-white/10 hover:bg-white/20 rounded-lg p-1.5 text-slate-50 flex items-center justify-center transition-colors"
                    >
                        <RotateCw size={16} />
                    </button>
                    <button
                        type="button"
                        onClick={handleDownload}
                        title="Download Image"
                        className="bg-white/10 hover:bg-white/20 rounded-lg p-1.5 text-slate-50 flex items-center justify-center transition-colors"
                    >
                        <Download size={16} />
                    </button>
                    <button
                        type="button"
                        onClick={onClose}
                        title="Close Preview (Esc)"
                        className="bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 rounded-lg p-1.5 text-red-300 flex items-center justify-center ml-1 transition-colors"
                    >
                        <X size={18} />
                    </button>
                </div>
            </div>

            {/* Main Image Stage */}
            <div
                className="flex-1 w-full flex items-center justify-center overflow-hidden py-4 relative"
                onClick={(e) => {
                    if (e.target === e.currentTarget) onClose()
                }}
            >
                {!isImgLoaded && (
                    <div className="absolute text-slate-400 text-sm flex items-center gap-2">
                        <div className="w-5 h-5 border-2 border-white/20 border-t-sky-400 rounded-full animate-spin" />
                        <span>Loading image...</span>
                    </div>
                )}

                <img
                    src={imageUrl}
                    alt={title}
                    onLoad={() => setIsImgLoaded(true)}
                    onClick={(e) => e.stopPropagation()}
                    style={{
                        transform: `scale(${scale}) rotate(${rotation}deg)`,
                        transition: "transform 0.2s cubic-bezier(0.2, 0, 0, 1)",
                        cursor: scale > 1 ? "grab" : "default",
                        display: isImgLoaded ? "block" : "none",
                    }}
                    className="max-w-[92vw] max-h-[78vh] object-contain rounded-[10px] shadow-2xl"
                />
            </div>

            {/* Footer Info */}
            <div className="px-3.5 py-1.5 bg-slate-900/70 rounded-full text-xs text-slate-400 tracking-wide shrink-0">
                Press <span className="text-white font-semibold">Esc</span> or click background to close • Zoom:{" "}
                {Math.round(scale * 100)}%
            </div>
        </div>
    )
}
