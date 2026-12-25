// Компонент панели управления масштабом
interface ScaleControlsProps {
  /** 1 — план целиком на экране */
  scale: number
  onZoomIn: () => void
  onZoomOut: () => void
  onResetScale: () => void
}

export const ScaleControls: React.FC<ScaleControlsProps> = ({ scale, onZoomIn, onZoomOut, onResetScale }) => (
  <div className="scale-controls" role="group" aria-label="Масштаб">
    <button type="button" onClick={onZoomOut} aria-label="Уменьшить">
      −
    </button>
    <button
      type="button"
      className="scale-reset"
      onClick={onResetScale}
      title="Показать план целиком"
      aria-label={`Показать план целиком, сейчас ${Math.round(scale * 100)}%`}
    >
      {Math.round(scale * 100)}%
    </button>
    <button type="button" onClick={onZoomIn} aria-label="Увеличить">
      +
    </button>
  </div>
)
