import React from 'react';
import { AccessibilityInfo, Keyboard, ScrollView, Text } from 'react-native';
import { act, render, screen, fireEvent } from '@testing-library/react-native';
import { UIProvider } from '../../theme/UIProvider';
import { Wizard, type WizardStep } from '../Wizard';

const STEPS: WizardStep[] = [
  { label: 'Account', content: <Text>account content</Text> },
  { label: 'Payment', content: <Text>payment content</Text> },
  { label: 'Confirm', content: <Text>confirm content</Text> },
];

function withProvider(children: React.ReactNode) {
  return <UIProvider mode="light">{children}</UIProvider>;
}

describe('Wizard', () => {
  it('shows only the current step content', () => {
    render(withProvider(<Wizard steps={STEPS} />));
    expect(screen.getByText('account content')).toBeOnTheScreen();
    expect(screen.queryByText('payment content')).not.toBeOnTheScreen();
  });

  it('does not animate the first step, and animates the ones it navigates to', () => {
    jest.useFakeTimers();
    const opacity = () => (screen.getByTestId('wizard-step').props.style as { opacity?: number }).opacity;

    render(withProvider(<Wizard steps={STEPS} />));
    expect(opacity()).toBe(1);

    fireEvent.press(screen.getByRole('button', { name: 'Next' }));
    expect(opacity()).toBe(0);

    act(() => jest.advanceTimersByTime(400));
    expect(opacity()).toBe(1);

    jest.useRealTimers();
  });

  it('animated={false} renders the step content without a wrapper', () => {
    render(withProvider(<Wizard steps={STEPS} animated={false} />));
    expect(screen.queryByTestId('wizard-step')).not.toBeOnTheScreen();
    expect(screen.getByText('account content')).toBeOnTheScreen();
  });

  it('hides Back on the first step', () => {
    render(withProvider(<Wizard steps={STEPS} />));
    expect(screen.queryByRole('button', { name: 'Back' })).not.toBeOnTheScreen();
  });

  it('onExit shows Back on the first step and calls it there', () => {
    const onExit = jest.fn();
    const onStepChange = jest.fn();
    render(withProvider(<Wizard steps={STEPS} onExit={onExit} onStepChange={onStepChange} />));
    fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(onExit).toHaveBeenCalledTimes(1);
    expect(onStepChange).not.toHaveBeenCalled();
  });

  it('with onExit, Back on a later step still goes to the previous step', () => {
    const onExit = jest.fn();
    render(withProvider(<Wizard steps={STEPS} onExit={onExit} />));
    fireEvent.press(screen.getByRole('button', { name: 'Next' }));
    fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByText('account content')).toBeOnTheScreen();
    expect(onExit).not.toHaveBeenCalled();
  });

  it('advances with Next', () => {
    render(withProvider(<Wizard steps={STEPS} />));
    fireEvent.press(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('payment content')).toBeOnTheScreen();
  });

  it('goes back with Back', () => {
    render(withProvider(<Wizard steps={STEPS} />));
    fireEvent.press(screen.getByRole('button', { name: 'Next' }));
    fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByText('account content')).toBeOnTheScreen();
  });

  it('shows Finish on the last step and calls onFinish', () => {
    const onFinish = jest.fn();
    render(withProvider(<Wizard steps={STEPS} onFinish={onFinish} />));
    fireEvent.press(screen.getByRole('button', { name: 'Next' }));
    fireEvent.press(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('button', { name: 'Finish' })).toBeOnTheScreen();
    fireEvent.press(screen.getByRole('button', { name: 'Finish' }));
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('canGoNext=false blocks advancing', () => {
    const blocked: WizardStep[] = [
      { label: 'A', content: <Text>a</Text>, canGoNext: false },
      { label: 'B', content: <Text>b</Text> },
    ];
    render(withProvider(<Wizard steps={blocked} />));
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    fireEvent.press(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('a')).toBeOnTheScreen();
  });

  it('respects a controlled current and reports changes', () => {
    const onStepChange = jest.fn();
    render(withProvider(<Wizard steps={STEPS} current={1} onStepChange={onStepChange} />));
    expect(screen.getByText('payment content')).toBeOnTheScreen();
    fireEvent.press(screen.getByRole('button', { name: 'Next' }));
    // controlled: it doesn't advance on its own, it only notifies
    expect(screen.getByText('payment content')).toBeOnTheScreen();
    expect(onStepChange).toHaveBeenCalledWith(2);
  });

  it('tapping a completed step in the indicator goes back to it', () => {
    render(withProvider(<Wizard steps={STEPS} />));
    fireEvent.press(screen.getByRole('button', { name: 'Next' }));
    fireEvent.press(screen.getByLabelText('Step 1 of 3: Account, completed'));
    expect(screen.getByText('account content')).toBeOnTheScreen();
  });

  it('tapping a future step does nothing (would skip validation)', () => {
    render(withProvider(<Wizard steps={STEPS} />));
    fireEvent.press(screen.getByLabelText('Step 3 of 3: Confirm, pending'));
    expect(screen.getByText('account content')).toBeOnTheScreen();
  });

  it('supports custom button labels', () => {
    render(withProvider(<Wizard steps={STEPS} nextLabel="Continue" />));
    expect(screen.getByRole('button', { name: 'Continue' })).toBeOnTheScreen();
  });

  it('scrolls its step content by default so a long form cannot overlap the footer', () => {
    render(withProvider(<Wizard steps={STEPS} />));
    const scroll = screen.getByTestId('wizard-content');
    expect(scroll.props.automaticallyAdjustKeyboardInsets).toBe(true);
    expect(scroll.props.keyboardShouldPersistTaps).toBe('handled');
  });

  it('scrollableContent={false} renders the content without a ScrollView', () => {
    render(withProvider(<Wizard steps={STEPS} scrollableContent={false} />));
    expect(screen.queryByTestId('wizard-content')).toBeNull();
  });

  it('renders a vertical indicator when asked', () => {
    render(withProvider(<Wizard steps={STEPS} orientation="vertical" />));
    expect(screen.getByText('account content')).toBeOnTheScreen();
  });

  it('announces the new step to screen readers on Next, not on mount', () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
    // RN's jest preset already mocks it: drop the calls other tests left.
    announce.mockClear();
    render(
      <UIProvider mode="light">
        <Wizard
          animated={false}
          steps={[
            { label: 'Account', content: <Text>one</Text> },
            { label: 'Plan', content: <Text>two</Text> },
          ]}
        />
      </UIProvider>
    );
    expect(announce).not.toHaveBeenCalled();
    fireEvent.press(screen.getByText('Next'));
    expect(announce).toHaveBeenCalledWith('Step 2 of 2: Plan');
    announce.mockRestore();
  });

  describe('keyboard (iOS)', () => {
    // UIProvider listens too: keep every keyboardDidHide callback and fire all.
    let hides: Array<() => void>;
    let removes: jest.Mock[];

    beforeEach(() => {
      hides = [];
      removes = [];
      jest.spyOn(Keyboard, 'addListener').mockImplementation(((event: string, cb: () => void) => {
        if (event === 'keyboardDidHide') hides.push(cb);
        const remove = jest.fn();
        removes.push(remove);
        return { remove } as never;
      }) as never);
    });

    afterEach(() => jest.restoreAllMocks());

    // RN's jest preset already mocks scrollTo with a jest.fn, and spyOn hands
    // back that same mock: clear it or calls leak between tests.
    const scrollToSpy = () => {
      // ScrollView's typings are a function component in RN 0.88; the jest
      // mock is a class, so its prototype is reached through `any`.
      const spy = jest.spyOn((ScrollView as any).prototype, 'scrollTo').mockImplementation(() => {});
      spy.mockClear();
      return spy;
    };

    const hideKeyboard = () => act(() => hides.forEach((cb) => cb()));

    function layoutScroll(offset: number, content: number, layout: number) {
      const scroll = screen.getByTestId('wizard-content');
      fireEvent(scroll, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 300, height: layout } } });
      fireEvent(scroll, 'contentSizeChange', 300, content);
      fireEvent.scroll(scroll, { nativeEvent: { contentOffset: { x: 0, y: offset } } });
    }

    it('pulls the offset back inside the content when the keyboard hides', () => {
      const scrollTo = scrollToSpy();
      render(withProvider(<Wizard steps={STEPS} />));
      // Content 600, viewport 400: the last valid offset is 200. The keyboard
      // inset had let it reach 500.
      layoutScroll(500, 600, 400);
      hideKeyboard();
      expect(scrollTo).toHaveBeenCalledWith({ y: 200, animated: true });
    });

    it('leaves a valid offset alone', () => {
      const scrollTo = scrollToSpy();
      render(withProvider(<Wizard steps={STEPS} />));
      layoutScroll(150, 600, 400);
      hideKeyboard();
      expect(scrollTo).not.toHaveBeenCalled();
    });

    it('listens only with a ScrollView, and unsubscribes on unmount', () => {
      render(withProvider(<Wizard steps={STEPS} scrollableContent={false} />)).unmount();
      const withoutScroll = hides.length;
      hides = [];
      removes = [];
      render(withProvider(<Wizard steps={STEPS} />)).unmount();
      expect(hides.length).toBe(withoutScroll + 1);
      removes.forEach((remove) => expect(remove).toHaveBeenCalled());
    });
  });
});
