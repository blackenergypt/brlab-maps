'use client'

import dynamic from 'next/dynamic'

const MapView = dynamic(() => import('./MapView'), {
  ssr: false,
  loading: () => (
    <div className="flex h-screen w-full items-center justify-center bg-black">
      <div className="flex flex-col items-center gap-4">
        <div className="text-3xl font-semibold tracking-widest">
          <span className="text-[#c9a050]">BR</span>
          <span className="text-white/80">LAB</span>
        </div>
        <div className="h-0.5 w-32 overflow-hidden rounded-full bg-white/10">
          <div className="h-full w-16 animate-pulse rounded-full bg-[#c9a050]" />
        </div>
      </div>
    </div>
  ),
})

export default function MapLoader() {
  return <MapView />
}
