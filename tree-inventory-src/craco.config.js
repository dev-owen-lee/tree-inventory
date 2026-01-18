module.exports = {
  devServer: {
    allowedHosts: "all",
  },
  webpack: {
    configure: (webpackConfig) => {
      // Disable CI environment variable to prevent warnings from being treated as errors
      process.env.CI = false;
      return webpackConfig;
    },
  },
};
