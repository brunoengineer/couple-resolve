import { render, screen } from '@testing-library/react-native';

import HomeScreen from '@/app/index';
import i18n from '@/i18n';

describe('Home screen', () => {
  afterEach(async () => {
    await i18n.changeLanguage('en');
  });

  it('shows the app name, tagline and disclaimer in English', async () => {
    await i18n.changeLanguage('en');
    await render(<HomeScreen />);
    expect(screen.getByText('Couple Resolve')).toBeOnTheScreen();
    expect(screen.getByText(/A disagreement, not a fight/)).toBeOnTheScreen();
    expect(screen.getByText('Just for fun, not therapy.')).toBeOnTheScreen();
  });

  it('shows the texts in Portuguese', async () => {
    await i18n.changeLanguage('pt-BR');
    await render(<HomeScreen />);
    expect(screen.getByText('Começar um debate')).toBeOnTheScreen();
    expect(screen.getByText('Só por diversão, não é terapia.')).toBeOnTheScreen();
  });

  it('keeps the start button disabled until debates exist (phase 2)', async () => {
    await render(<HomeScreen />);
    expect(screen.getByRole('button', { name: 'Start a debate' })).toBeDisabled();
  });
});
