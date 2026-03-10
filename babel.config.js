module.exports = function (api) {
  api.cache.using(() => process.env.NODE_ENV);
  const isTest = process.env.NODE_ENV === 'test';
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      // nativewind/babel returns a preset-shaped object which newer @babel/core
      // rejects when registered as a plugin — skip it in the Jest environment.
      ...(isTest ? [] : ['nativewind/babel']),
      'react-native-reanimated/plugin',
    ],
  };
};
