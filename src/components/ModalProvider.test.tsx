import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { ModalProvider, useModalQueue, type ModalProviderOptions } from './ModalProvider'
import type { ModalContent } from '../hooks/useModalContext'

const CLOSE = '✖'

const Opener = ({ content, onClose }: { content: ModalContent; onClose?: () => unknown }) => {
  const { queueModal } = useModalQueue()
  return <button onClick={() => queueModal({ content, onClose })}>open</button>
}

const setup = (content: ModalContent, onClose?: () => unknown, options?: ModalProviderOptions) =>
  render(
    <ModalProvider options={options}>
      <Opener content={content} onClose={onClose} />
    </ModalProvider>
  )

const open = () => fireEvent.click(screen.getByText('open'))

beforeEach(() => {
  sessionStorage.clear()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('ModalProvider', () => {
  it('opens a text modal and closes it with the close button', async () => {
    setup('Hello')
    open()
    expect(screen.getByText('Hello')).toBeTruthy()

    fireEvent.click(screen.getByText(CLOSE))
    await waitFor(() => expect(screen.queryByText('Hello')).toBeNull())
  })

  it('renders a custom React element', () => {
    setup(<h1>Custom</h1>)
    open()
    expect(screen.getByRole('heading', { name: 'Custom' })).toBeTruthy()
  })

  it('stacks modals and closes only the chosen one', async () => {
    setup('Stacked')
    open()
    open()
    expect(screen.getAllByText('Stacked')).toHaveLength(2)

    fireEvent.click(screen.getAllByText(CLOSE)[1])
    await waitFor(() => expect(screen.getAllByText('Stacked')).toHaveLength(1))
  })

  it('waits for an async onClose and calls it once', async () => {
    let finish = () => {}
    const onClose = vi.fn(() => new Promise<void>((resolve) => { finish = resolve }))
    setup('Async', onClose)
    open()

    fireEvent.click(screen.getByText(CLOSE))
    fireEvent.click(screen.getByText(CLOSE))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Async')).toBeTruthy()

    finish()
    await waitFor(() => expect(screen.queryByText('Async')).toBeNull())
  })

  it('still closes when onClose throws and rethrowOnCloseError is false', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    setup('Failing', () => { throw new Error('boom') }, { rethrowOnCloseError: false })
    open()

    fireEvent.click(screen.getByText(CLOSE))
    await waitFor(() => expect(screen.queryByText('Failing')).toBeNull())
  })

  it('logs nothing unless universalLogs is on', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    setup('Quiet')
    open()
    fireEvent.click(screen.getByText(CLOSE))
    await waitFor(() => expect(screen.queryByText('Quiet')).toBeNull())
    expect(log).not.toHaveBeenCalled()
  })

  it('does not bring back modals after a reload, because their callbacks cannot be restored', () => {
    const { unmount } = setup('Before reload')
    open()
    unmount()

    setup('Before reload')
    expect(screen.queryByText('Before reload')).toBeNull()
  })
})
