import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Strict Mode double-invokes effects in dev, which breaks WebGL/mapbox initialization
  reactStrictMode: false,
  transpilePackages: ['mapbox-gl', 'deck.gl', '@deck.gl/core', '@deck.gl/layers', '@deck.gl/mesh-layers', '@deck.gl/extensions'],
}

export default nextConfig
