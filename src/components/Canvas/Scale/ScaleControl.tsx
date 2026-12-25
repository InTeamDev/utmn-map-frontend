import { Icon } from '../../icons'

// Компонент панели управления масштабом
interface ScaleControlsProps {
  /** 1 — план целиком на экране */
  scale: number
  /** Иконки вместо знаков и процента: так панель выглядит у посетителя. */
  withIcons?: boolean
  onZoomIn: () => void
  onZoomOut: () => void
  onResetScale: () => void
}

export const ScaleControls: React.FC<ScaleControlsProps> = ({
  scale,
  withIcons,
  onZoomIn,
  onZoomOut,
  onResetScale,
}) => (
  <div className="scale-controls" role="group" aria-label="Масштаб">
    <button type="button" onClick={onZoomOut} aria-label="Уменьшить">
      {withIcons ? <Icon name="minus" /> : '−'}
    </button>
    <button
      type="button"
      className="scale-reset"
      onClick={onResetScale}
      title="Показать план целиком"
      aria-label={`Показать план целиком, сейчас ${Math.round(scale * 100)}%`}
    >
      {withIcons ? <Icon name="fit" /> : `${Math.round(scale * 100)}%`}
    </button>
    <button type="button" onClick={onZoomIn} aria-label="Увеличить">
      {withIcons ? <Icon name="plus" /> : '+'}
    </button>
  </div>
)
