// @vitest-environment jsdom
import { render } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

const toasterProps = vi.fn()
vi.mock("sonner", () => ({
  Toaster: (props: Record<string, unknown>) => {
    toasterProps(props)
    return null
  },
}))

import { AppToaster } from "./app-toaster"

function mockScreen(phone: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: phone && query === "(max-width: 600px)",
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
}

describe("AppToaster", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    toasterProps.mockClear()
  })

  it("téléphone : toasts en haut (ne couvrent jamais « Encaisser » ni les onglets)", () => {
    mockScreen(true)
    render(<AppToaster />)
    expect(toasterProps).toHaveBeenLastCalledWith(expect.objectContaining({ position: "top-center", richColors: true }))
  })

  it("ordinateur : inchangé, en bas à droite", () => {
    mockScreen(false)
    render(<AppToaster />)
    expect(toasterProps).toHaveBeenLastCalledWith(expect.objectContaining({ position: "bottom-right", richColors: true }))
  })
})
