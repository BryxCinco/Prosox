/** @type {import('next').NextConfig} */
const nextConfig = {
  webpack: (config) => {
    // transformers.js ships Node-only backends we never use in the browser
    config.resolve.alias = {
      ...config.resolve.alias,
      sharp$: false,
      'onnxruntime-node$': false,
    };
    return config;
  },
};

export default nextConfig;
