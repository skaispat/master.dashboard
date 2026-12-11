import { useState } from "react"
import { Maximize2, X, ChevronLeft, ChevronRight } from "lucide-react"

export default function PhotoGallery({ photos = [], emptyMessage = "No photos attached" }) {
    const [activeIdx, setActiveIdx] = useState(null)

    if (!photos || photos.length === 0) {
        return <span className="text-[0.8rem] text-slate-500">{emptyMessage}</span>
    }

    const handleNext = (e) => {
        e.stopPropagation()
        if (activeIdx !== null) {
            setActiveIdx((activeIdx + 1) % photos.length)
        }
    }

    const handlePrev = (e) => {
        e.stopPropagation()
        if (activeIdx !== null) {
            setActiveIdx((activeIdx - 1 + photos.length) % photos.length)
        }
    }

    return (
        <>
            <div className="flex flex-wrap gap-2">
                {photos.map((p, idx) => {
                    const url = p.photo_url || p.url
                    return (
                        <div
                            key={idx}
                            onClick={() => setActiveIdx(idx)}
                            title="Click to expand"
                            className="w-[72px] h-[72px] rounded-lg overflow-hidden cursor-pointer border border-slate-200 relative bg-black group"
                        >
                            <img
                                src={url}
                                alt={p.file_name || `Photo ${idx + 1}`}
                                className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-black/35 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                <Maximize2 size={16} color="#fff" />
                            </div>
                        </div>
                    )
                })}
            </div>

            {activeIdx !== null && (
                <div
                    className="fixed inset-0 bg-black/90 z-[99999] flex items-center justify-center p-6"
                    onClick={() => setActiveIdx(null)}
                >
                    <button
                        type="button"
                        onClick={() => setActiveIdx(null)}
                        className="absolute top-5 right-6 text-white p-2 rounded-lg hover:bg-white/10"
                    >
                        <X size={28} />
                    </button>

                    {photos.length > 1 && (
                        <button
                            type="button"
                            onClick={handlePrev}
                            className="absolute left-5 text-white p-3 rounded-full bg-white/10 hover:bg-white/20"
                        >
                            <ChevronLeft size={32} />
                        </button>
                    )}

                    <div
                        className="max-w-[90vw] max-h-[85vh] text-center"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <img
                            src={photos[activeIdx].photo_url || photos[activeIdx].url}
                            alt="Expanded view"
                            className="max-w-full max-h-[80vh] object-contain rounded-lg shadow-2xl mx-auto"
                        />
                        <div className="text-slate-400 text-sm mt-3">
                            {photos[activeIdx].file_name || `Photo ${activeIdx + 1} of ${photos.length}`}
                        </div>
                    </div>

                    {photos.length > 1 && (
                        <button
                            type="button"
                            onClick={handleNext}
                            className="absolute right-5 text-white p-3 rounded-full bg-white/10 hover:bg-white/20"
                        >
                            <ChevronRight size={32} />
                        </button>
                    )}
                </div>
            )}
        </>
    )
}
