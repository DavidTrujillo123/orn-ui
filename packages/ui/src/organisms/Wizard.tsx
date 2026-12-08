import React, { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  AccessibilityInfo,
  Keyboard,
  Platform,
  ScrollView,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { createStyles } from '../theme/createStyles';
import { useLabels } from '../theme/UIProvider';
import { KeyboardHandled } from '../theme/KeyboardAvoidance';
import { useReduceMotion } from '../theme/useReduceMotion';
import { Steps, type StepItem } from '../molecules/Steps';
import { Button } from '../atoms/Button';
import { Transition } from '../atoms/Transition';

export interface WizardStep extends StepItem {
  content: React.ReactNode;
  /** `false` blocks advancing from this step (validation). @default true */
  canGoNext?: boolean;
}

export interface WizardProps {
  /** The steps, in order: label, optional description, content and `canGoNext`. */
  steps: WizardStep[];
  /** Current step (controlled). If omitted, the Wizard manages its own state. */
  current?: number;
  /** Called with the new index when the step changes (Back, Next or a tap on the indicator). */
  onStepChange?: (index: number) => void;
  /** Called when the finish button is pressed on the last step. */
  onFinish?: () => void;
  /**
   * Shows the back button on the first step too, where it leaves the flow
   * (navigate back, confirm discarding). Without it the first step has no
   * back button.
   */
  onExit?: () => void;
  /** Layout of the step indicator: a row or a column. @default 'horizontal' */
  orientation?: 'horizontal' | 'vertical';
  /** What the circle of a completed step shows: a check, or its number. @default 'check' */
  completedIndicator?: 'check' | 'number';
  /** Allows returning to an already-completed step by tapping it in the indicator. @default true */
  allowStepNavigation?: boolean;
  /** Text of the back button (on the first step only with `onExit`). @default labels.back */
  backLabel?: string;
  /** Text of the next button. @default labels.next */
  nextLabel?: string;
  /** Text of the next button on the last step. @default labels.finish */
  finishLabel?: string;
  /**
   * The step content scrolls when it doesn't fit. Set to false only if
   * a step renders its own virtualized list (nesting a
   * VirtualizedList inside a ScrollView breaks virtualization).
   * @default true
   */
  scrollableContent?: boolean;
  /**
   * The step content slides in following the navigation direction.
   * Only opacity and transform, so the animation runs on the native thread.
   * @default true
   */
  animated?: boolean;
  style?: StyleProp<ViewStyle>;
}

const useStyles = createStyles((theme) => ({
  container: { flex: 1, gap: theme.tokens.spacing.xl },
  content: { flex: 1 },
  contentInner: { flexGrow: 1, paddingBottom: theme.tokens.spacing.sm },
  footer: { flexDirection: 'row', gap: theme.tokens.spacing.md },
  footerButton: { flex: 1 },
}));

/**
 * Wizard
 * Multi-step flow: indicator (Steps) + content of the current step +
 * navigation bar. Works controlled (`current` + `onStepChange`) or on its
 * own. `canGoNext: false` on a step disables moving forward, which is where
 * that step's form validation hooks in.
 *
 * Design:
 * - Chunking (Miller) + Hick's law: a long form split into a few steps, one
 *   decision set at a time.
 * - Continuity: the content slides in the direction of travel (a fade with
 *   Reduce Motion), so forward and back feel like a path.
 * - Proximity + Fitts's law: Back and Next share one row at the bottom, full
 *   width, within thumb reach; Next is the filled one (Von Restorff). With
 *   `onExit` the first step keeps the same pair, so the row doesn't change
 *   shape between steps (Jakob: Back is always where it was).
 * - Error prevention: Next stays disabled until the step is valid, and the
 *   indicator only jumps back, never past an unvalidated step.
 * - Screen readers: each step change is announced ("Step 2 of 3: Plan").
 */
export function Wizard({
  steps,
  current: controlledCurrent,
  onStepChange,
  onFinish,
  onExit,
  orientation = 'horizontal',
  completedIndicator = 'check',
  allowStepNavigation = true,
  backLabel,
  nextLabel,
  finishLabel,
  scrollableContent = true,
  animated = true,
  style,
}: WizardProps) {
  const styles = useStyles();
  const labels = useLabels();
  const reduceMotion = useReduceMotion();
  const [uncontrolled, setUncontrolled] = useState(0);
  const isControlled = controlledCurrent !== undefined;
  const current = isControlled ? controlledCurrent : uncontrolled;

  const goTo = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(index, steps.length - 1));
      if (!isControlled) setUncontrolled(clamped);
      onStepChange?.(clamped);
    },
    [isControlled, onStepChange, steps.length]
  );

  const stepItems = useMemo(
    () => steps.map(({ label, description }) => ({ label, description })),
    [steps]
  );

  // The ref still holds the previous step during the render that brings the new one.
  const previous = useRef(current);
  const forward = current >= previous.current;
  const entered = useRef(false);
  useEffect(() => {
    // Next/Back keep the focus on the button: without this the reader never
    // learns that the content changed. Not on mount, only on a change.
    if (entered.current && previous.current !== current) {
      const step = steps[current];
      if (step) {
        AccessibilityInfo.announceForAccessibility(
          labels.stepOf
            .replace('{n}', String(current + 1))
            .replace('{total}', String(steps.length))
            .replace('{label}', step.label)
        );
      }
    }
    previous.current = current;
    entered.current = true;
    // Only a step change announces; new `steps` with the same step don't.
  }, [current]);

  // iOS: automaticallyAdjustKeyboardInsets adds the keyboard's height as a
  // bottom inset and removes it when the keyboard hides, but leaves the
  // offset where it was. Scrolled to the end, that left a blank band the
  // size of the keyboard above the footer until the next drag. Once the
  // keyboard is gone, pull the offset back inside the content.
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const metrics = useRef({ offset: 0, content: 0, layout: 0 });
  useEffect(() => {
    if (Platform.OS !== 'ios' || !scrollableContent) return undefined;
    const subscription = Keyboard.addListener('keyboardDidHide', () => {
      const { offset, content, layout } = metrics.current;
      const max = Math.max(0, content - layout);
      if (offset > max) scrollRef.current?.scrollTo({ y: max, animated: !reduceMotion });
    });
    return () => subscription.remove();
  }, [scrollableContent, reduceMotion]);

  const handleScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    metrics.current.offset = event.nativeEvent.contentOffset.y;
  }, []);
  const handleContentSize = useCallback((_width: number, height: number) => {
    metrics.current.content = height;
  }, []);
  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    metrics.current.layout = event.nativeEvent.layout.height;
  }, []);

  const activeStep = steps[current];
  const isFirst = current === 0;
  const isLast = current === steps.length - 1;
  const canGoNext = activeStep?.canGoNext !== false;

  const handleNext = () => {
    if (isLast) onFinish?.();
    else goTo(current + 1);
  };

  // The outgoing step isn't animated: keeping both mounted at once would
  // duplicate the forms and their state.
  const renderContent = () =>
    animated ? (
      <Transition
        key={current}
        testID="wizard-step"
        preset={['fade', forward ? 'slide-left' : 'slide-right']}
        appear={entered.current}
      >
        {activeStep?.content}
      </Transition>
    ) : (
      activeStep?.content
    );

  return (
    <View style={[styles.container, style]}>
      <Steps
        steps={stepItems}
        current={current}
        orientation={orientation}
        completedIndicator={completedIndicator}
        // You can only go back by tapping the indicator; jumping forward
        // would skip the validation of the steps in between.
        onStepPress={allowStepNavigation ? (index) => index < current && goTo(index) : undefined}
      />

      {/* The content scrolls instead of overflowing: with the keyboard open a
          long form ate the footer and the buttons ended up painted over the
          fields. */}
      {scrollableContent ? (
        <ScrollView
          ref={scrollRef}
          testID="wizard-content"
          style={styles.content}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          onContentSizeChange={handleContentSize}
          onLayout={handleLayout}
          contentContainerStyle={styles.contentInner}
          nestedScrollEnabled
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          showsVerticalScrollIndicator={false}
        >
          {/* iOS: the ScrollView already lifts the field (automaticallyAdjustKeyboardInsets).
              Android doesn't have that prop: there the root host handles it. */}
          {Platform.OS === 'ios' ? <KeyboardHandled>{renderContent()}</KeyboardHandled> : renderContent()}
        </ScrollView>
      ) : (
        <View style={styles.content}>{renderContent()}</View>
      )}

      <View style={styles.footer}>
        {(!isFirst || !!onExit) && (
          <Button
            title={backLabel ?? labels.back}
            variant="outline"
            onPress={isFirst ? () => onExit?.() : () => goTo(current - 1)}
            style={styles.footerButton}
          />
        )}
        <Button
          title={isLast ? (finishLabel ?? labels.finish) : (nextLabel ?? labels.next)}
          onPress={handleNext}
          disabled={!canGoNext}
          style={styles.footerButton}
        />
      </View>
    </View>
  );
}
