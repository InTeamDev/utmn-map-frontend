import React, { useEffect, useId, useMemo, useRef, useState } from 'react'
import CabinetIcon from '../../assets/Point Icon.svg'
import styles from './DropDown.module.css'

export interface DropdownOption {
  value: string
  label: string
  hint?: string
  icon?: string
  /** Другие слова, по которым вариант тоже находится. */
  keywords?: string
}

interface DropdownProps {
  label: string
  options: DropdownOption[]
  value: string | null
  onChange: (value: string | null) => void
}

const normalize = (text: string) => text.toLowerCase().replace(/ё/g, 'е')

const Dropdown: React.FC<DropdownProps> = ({ label, options, value, onChange }) => {
  const id = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  // null — пользователь ничего не печатает, в поле показываем выбранное место
  const [query, setQuery] = useState<string | null>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [active, setActive] = useState(0)

  const selected = options.find((option) => option.value === value)
  const text = query ?? (selected ? [selected.label, selected.hint].filter(Boolean).join(', ') : '')

  const filtered = useMemo(() => {
    const words = normalize(query ?? '')
      .split(/\s+/)
      .filter(Boolean)
    return options.filter((option) => {
      const haystack = normalize(`${option.label} ${option.hint ?? ''} ${option.keywords ?? ''}`)
      return words.every((word) => haystack.includes(word))
    })
  }, [options, query])

  const close = () => {
    setIsOpen(false)
    setQuery(null)
  }

  const open = () => {
    if (isOpen) return
    setIsOpen(true)
    setActive(Math.max(0, query === null ? options.findIndex((option) => option.value === value) : 0))
  }

  const select = (option: DropdownOption) => {
    onChange(option.value)
    close()
  }

  useEffect(() => {
    if (isOpen) listRef.current?.children[active]?.scrollIntoView?.({ block: 'nearest' })
  }, [active, isOpen])

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!isOpen) {
        open()
      } else if (filtered.length) {
        setActive((active + (e.key === 'ArrowDown' ? 1 : filtered.length - 1)) % filtered.length)
      }
    } else if (e.key === 'Enter' && isOpen) {
      e.preventDefault()
      if (filtered[active]) select(filtered[active])
    } else if (e.key === 'Escape') {
      close()
    }
  }

  return (
    <div
      className={styles.dropdownContainer}
      ref={rootRef}
      onBlur={(e) => {
        if (!rootRef.current?.contains(e.relatedTarget as Node | null)) close()
      }}
    >
      <div className={styles.innerBox}>
        <img className={styles.iconLeft} src={CabinetIcon} alt="" width={28} height={28} />
        <input
          ref={inputRef}
          id={`${id}-input`}
          type="text"
          className={styles.input}
          role="combobox"
          aria-label={label}
          aria-expanded={isOpen}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={isOpen && filtered.length ? `${id}-${active}` : undefined}
          placeholder={`${label}?`}
          autoComplete="off"
          value={text}
          onChange={(e) => {
            setQuery(e.target.value)
            setIsOpen(true)
            setActive(0)
          }}
          onFocus={(e) => {
            e.target.select()
            open()
          }}
          onClick={open}
          onKeyDown={handleKeyDown}
        />
        {(text || value) && (
          <button
            type="button"
            className={styles.clear}
            aria-label={`Очистить поле «${label}»`}
            onClick={() => {
              onChange(null)
              setQuery('')
              inputRef.current?.focus()
            }}
          >
            ×
          </button>
        )}
      </div>
      {isOpen && filtered.length > 0 && (
        <ul className={styles.optionsList} id={`${id}-list`} role="listbox" aria-label={label} ref={listRef}>
          {filtered.map((option, i) => (
            <li
              key={option.value}
              id={`${id}-${i}`}
              role="option"
              aria-selected={option.value === value}
              className={`${styles.option} ${i === active ? styles.active : ''}`}
              // Не даём полю потерять фокус раньше, чем сработает клик
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                select(option)
                inputRef.current?.blur() // на телефоне убирает клавиатуру с карты
              }}
            >
              {option.icon && <img src={option.icon} alt="" className={styles.optionIcon} />}
              <span className={styles.optionLabel}>{option.label}</span>
              {option.hint && <span className={styles.hint}>{option.hint}</span>}
            </li>
          ))}
        </ul>
      )}
      {isOpen && filtered.length === 0 && (
        <div className={`${styles.optionsList} ${styles.noResults}`} role="status">
          Ничего не найдено. Проверьте номер аудитории.
        </div>
      )}
    </div>
  )
}

export default Dropdown
