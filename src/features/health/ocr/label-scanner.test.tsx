import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { fithealth } from "@/api/fithealth";
import { LabelScanner } from "./label-scanner";

vi.mock("./image", async (original) => ({ ...(await original<typeof import("./image")>()), cropImage: vi.fn(async () => new Blob(["crop"])) }));

const stop = vi.fn();

beforeEach(() => {
  stop.mockReset();
  URL.createObjectURL = vi.fn(() => "blob:label");
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(fithealth, "ocrCapabilities").mockResolvedValue({ ai: true });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const pick = () => fireEvent.change(screen.getByLabelText("Choose from gallery"), { target: { files: [new File(["x"], "label.jpg", { type: "image/jpeg" })] } });

it("reads a gallery photo with AI, with consent ticked from the start and no server OCR", async () => {
  const extract = vi.spyOn(fithealth, "extractLabel").mockRejectedValue(new Error("offline"));
  const onPhoto = vi.fn();
  render(<LabelScanner onApply={vi.fn()} onPhoto={onPhoto} />);
  pick();
  expect(onPhoto).toHaveBeenLastCalledWith(expect.any(File));

  expect(await screen.findByRole("checkbox")).toBeChecked();
  expect(screen.queryByRole("button", { name: "Try server OCR" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Read with AI" }));
  await waitFor(() => expect(extract).toHaveBeenCalledTimes(1));

  fireEvent.click(screen.getByRole("checkbox"));
  expect(screen.getByRole("button", { name: "Read with AI" })).toBeDisabled();

  fireEvent.click(screen.getByRole("button", { name: "Remove photo" }));
  expect(onPhoto).toHaveBeenLastCalledWith(null);
});

it("takes a photo with the in-app camera and stops the camera afterwards", async () => {
  const getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [{ stop }] });
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done) => done(new Blob(["frame"], { type: "image/jpeg" })));
  const onPhoto = vi.fn();
  render(<LabelScanner onApply={vi.fn()} onPhoto={onPhoto} />);

  fireEvent.click(screen.getByRole("button", { name: "Take photo" }));
  await waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(1));
  const video = screen.getByLabelText("Camera");
  Object.defineProperties(video, { videoWidth: { value: 1440 }, videoHeight: { value: 1920 } });
  fireEvent.loadedMetadata(video);
  fireEvent.click(screen.getByRole("button", { name: "Capture" }));

  await waitFor(() => expect(onPhoto).toHaveBeenLastCalledWith(expect.any(File)));
  expect(stop).toHaveBeenCalled();
  expect(screen.queryByLabelText("Camera")).not.toBeInTheDocument();
});
