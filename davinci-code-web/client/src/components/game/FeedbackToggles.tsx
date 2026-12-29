import { canVibrate, useFeedbackStore } from '../../effects/feedback';

export default function FeedbackToggles() {
  const { sound, vibration, toggleSound, toggleVibration } = useFeedbackStore();
  const className = (on: boolean) => `min-h-[44px] min-w-[44px] text-lg ${on ? '' : 'opacity-40 grayscale'}`;

  return (
    <>
      <button type="button" aria-label="효과음" aria-pressed={sound} onClick={toggleSound} className={className(sound)}>
        {sound ? '🔊' : '🔇'}
      </button>
      {canVibrate && (
        <button
          type="button"
          aria-label="진동"
          aria-pressed={vibration}
          onClick={toggleVibration}
          className={className(vibration)}
        >
          📳
        </button>
      )}
    </>
  );
}
