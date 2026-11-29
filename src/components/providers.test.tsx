import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import Providers from '@/components/providers'

vi.mock('next-themes', () => ({
  ThemeProvider: ({
    children,
    defaultTheme,
  }: {
    children: React.ReactNode
    defaultTheme: string
  }) => (
    <div data-default-theme={defaultTheme} data-testid="theme-provider">
      {children}
    </div>
  ),
}))

vi.mock('@/components/auth/auth-state-sync', () => ({
  default: () => <div data-testid="auth-state-sync" />,
}))

describe('Providers', () => {
  it('renders app providers, auth sync, and children', () => {
    render(
      <Providers>
        <div>App child</div>
      </Providers>
    )

    expect(screen.getByTestId('theme-provider')).toHaveAttribute(
      'data-default-theme',
      'dark'
    )
    expect(screen.getByTestId('auth-state-sync')).toBeInTheDocument()
    expect(screen.getByText('App child')).toBeInTheDocument()
  })
})
