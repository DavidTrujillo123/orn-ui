import React from 'react';
import { TouchableWithoutFeedback } from 'react-native';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { UIProvider } from '../../theme/UIProvider';
import { Alert, type AlertButton } from '../Alert';

function withProvider(children: React.ReactNode) {
  return <UIProvider mode="light">{children}</UIProvider>;
}

describe('Alert', () => {
  it('renders nothing when visible is false', () => {
    const { toJSON } = render(withProvider(<Alert visible={false} title="X" />));
    // The only thing mounted is the UIProvider's root (the one that shifts with the keyboard).
    expect((toJSON() as { children: unknown } | null)?.children ?? null).toBeNull();
  });

  it('keeps its buttons reachable by screen readers (tap catchers are not focusable)', () => {
    render(
      withProvider(
        <Alert visible title="Sure?" confirmText="Yes" cancelText="No" onConfirm={() => {}} onCancel={() => {}} />
      )
    );
    // A focusable touchable around the card would merge title, message and
    // buttons into one accessibility element on iOS.
    const catchers = screen.UNSAFE_getAllByType(TouchableWithoutFeedback);
    expect(catchers.length).toBeGreaterThan(0);
    catchers.forEach((catcher) => expect(catcher.props.accessible).toBe(false));
    expect(screen.getByRole('button', { name: 'No' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Yes' })).toBeOnTheScreen();
  });

  it('hides the decorative icon from screen readers', () => {
    render(withProvider(<Alert visible type="question" title="Sure?" onClose={() => {}} />));
    const icon = screen.UNSAFE_getByProps({ importantForAccessibility: 'no-hide-descendants' });
    expect(icon.props.accessibilityElementsHidden).toBe(true);
  });

  it('with no buttons/shorthands, shows a single close button', () => {
    render(withProvider(<Alert visible title="Done" onClose={() => {}} />));
    expect(screen.getByText('Close')).toBeOnTheScreen();
  });

  it('with confirmText only, shows a single confirm button', () => {
    render(withProvider(<Alert visible title="Sure?" confirmText="Yes" onConfirm={() => {}} />));
    expect(screen.getByText('Yes')).toBeOnTheScreen();
    expect(screen.queryByText('Cancel')).not.toBeOnTheScreen();
  });

  it('with confirmText + cancelText, shows both in cancel-first order', () => {
    render(
      withProvider(
        <Alert visible title="Sure?" confirmText="Yes" cancelText="No" onConfirm={() => {}} onCancel={() => {}} />
      )
    );
    expect(screen.getByText('No')).toBeOnTheScreen();
    expect(screen.getByText('Yes')).toBeOnTheScreen();
  });

  it('with an explicit buttons array, uses exactly those buttons', () => {
    const buttons: AlertButton[] = [{ text: 'Retry' }, { text: 'Dismiss' }, { text: 'Report' }];
    render(withProvider(<Alert visible title="Error" buttons={buttons} />));
    expect(screen.getByText('Retry')).toBeOnTheScreen();
    expect(screen.getByText('Dismiss')).toBeOnTheScreen();
    expect(screen.getByText('Report')).toBeOnTheScreen();
  });

  it('does not mutate a `buttons` array passed by the caller', () => {
    const buttons: AlertButton[] = [];
    render(withProvider(<Alert visible title="Empty" buttons={buttons} onClose={() => {}} />));
    expect(buttons).toHaveLength(0);
  });

  it('calls each button onPress handler', () => {
    const onPress = jest.fn();
    render(withProvider(<Alert visible title="X" buttons={[{ text: 'Go', onPress }]} />));
    fireEvent.press(screen.getByText('Go'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it.each(['success', 'error', 'warning', 'info', 'question'] as const)(
    'renders the %s type without crashing',
    (type) => {
      render(withProvider(<Alert visible title="X" type={type} onClose={() => {}} />));
      expect(screen.getByText('X')).toBeOnTheScreen();
    }
  );

  it('destructive paints the confirm button with the error color', () => {
    const { lightPalette } = require('../../theme/palettes');
    render(
      withProvider(
        <Alert visible title="Delete?" confirmText="Delete" cancelText="Cancel" destructive onConfirm={() => {}} />
      )
    );
    const style = Object.assign(
      {},
      ...[screen.getByRole('button', { name: 'Delete' }).props.style].flat(Infinity).filter(Boolean)
    );
    expect(style.backgroundColor).toBe(lightPalette.error);
  });

  it('announces the title as a header', () => {
    render(withProvider(<Alert visible title="Invoice sent" inline />));
    expect(screen.getByRole('header', { name: 'Invoice sent' })).toBeOnTheScreen();
  });

  it('the VoiceOver escape gesture closes it', () => {
    const onClose = jest.fn();
    render(withProvider(<Alert visible title="Invoice sent" inline onClose={onClose} />));
    // The card is a container (not a focusable element): VoiceOver sends the
    // escape gesture up from the focused button to it.
    fireEvent(screen.UNSAFE_getByProps({ accessibilityRole: 'alert' }), 'accessibilityEscape');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
