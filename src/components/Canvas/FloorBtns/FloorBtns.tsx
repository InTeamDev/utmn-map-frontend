import { FloorWithData } from '../../../services/interfaces/floor'
import { floorLabel, floorNumber } from '../../../utils/places'

// Компонент панели кнопок этажей
interface FloorButtonsProps {
  floors: FloorWithData[]
  currentFloorId: string | null
  /** Этажи, по которым проходит маршрут: помечаются точкой. */
  routeFloorIds: string[]
  onFloorChange: (floorId: string) => void
}

export const FloorButtons: React.FC<FloorButtonsProps> = ({ floors, currentFloorId, routeFloorIds, onFloorChange }) => (
  <div className="floor-buttons" role="group" aria-label="Этажи">
    {[...floors]
      .sort((a, b) => floorNumber(b.floor) - floorNumber(a.floor))
      .map(({ floor }) => {
        const isActive = floor.id === currentFloorId
        const onRoute = routeFloorIds.includes(floor.id)
        const label = floorLabel(floor)
        return (
          <button
            key={floor.id}
            type="button"
            className={`button ${isActive ? 'active' : ''} ${onRoute ? 'on-route' : ''}`}
            aria-pressed={isActive}
            aria-label={onRoute ? `${label}, на маршруте` : label}
            onClick={() => onFloorChange(floor.id)}
          >
            {label.match(/-?\d+/)?.[0] ?? label}
            <span className="tooltip" aria-hidden="true">
              {label}
            </span>
          </button>
        )
      })}
  </div>
)
