import type { Preview } from '@storybook/react-vite';

import '../src/styles/theme.css';

const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'Dashboard theme',
      toolbar: {
        icon: 'paintbrush',
        items: [
          { value: 'dark', title: 'Dark' },
          { value: 'light', title: 'Light' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: 'dark' },
  parameters: { backgrounds: { disable: true } },
  decorators: [
    (Story, { globals, parameters }) => {
      document.documentElement.dataset.theme = globals.theme;
      document.body.style.backgroundImage = parameters.dashboardSurface
        ? ''
        : 'none';
      return Story();
    },
  ],
};

export default preview;
