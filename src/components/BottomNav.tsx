import { NavLink } from 'react-router-dom';
import { Icon, type IconName } from './Icon';

const ITEMS: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Timer', icon: 'timer' },
  { to: '/results', label: 'Recorded Times', icon: 'list' },
];

export function BottomNav() {
  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-0 left-0 right-0 z-20 max-w-md mx-auto bg-surface-lowest shadow-sm border-t border-outline-variant px-gutter-md pt-gutter-sm pb-[max(8px,env(safe-area-inset-bottom))]"
    >
      <ul className="grid grid-cols-2 gap-gutter-sm">
        {ITEMS.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-gutter-xs py-gutter-xs text-label-sm ${
                  isActive ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`inline-flex items-center justify-center px-gutter-md py-gutter-xs rounded-full ${
                      isActive ? 'bg-primary-container text-on-primary-container' : ''
                    }`}
                  >
                    <Icon name={item.icon} />
                  </span>
                  <span>{item.label}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
