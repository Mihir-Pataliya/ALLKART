import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { BrowserRouter } from "react-router";
import { MarketplaceProvider } from "./context/MarketplaceContext";
import { api } from "./services/api";
import App from "./App";

jest.mock("./services/api", () => ({ api: jest.fn() }));

const catalog = [
  { _id: "one", name: "Studio headphones", category: "Tech & gadgets", price: 99, stock: 5, image: "/test-image.jpg", description: "Wireless sound" },
  { _id: "two", name: "Stoneware coffee set", category: "Home & living", price: 40, stock: 2, image: "/test-image.jpg", description: "Hand-finished mugs" },
];

beforeEach(() => {
  api.mockImplementation((path) => Promise.resolve(path === "/products" ? { products: catalog } : { categories: [] }));
  localStorage.clear();
});

afterEach(() => {
  jest.restoreAllMocks();
});

test("loads marketplace listings and filters them with universal search", async () => {
  render(<BrowserRouter><MarketplaceProvider><App /></MarketplaceProvider></BrowserRouter>);

  expect(await screen.findByText("Studio headphones")).toBeInTheDocument();
  fireEvent.change(screen.getByRole("textbox", { name: /search products/i }), { target: { value: "coffee" } });

  expect(screen.getByText("Stoneware coffee set")).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByText("Studio headphones")).not.toBeInTheDocument());
  await waitFor(() => expect(screen.queryByText("Finding the good stuff…")).not.toBeInTheDocument());
});

test("shows the shopping bag empty state before adding products", async () => {
  render(<BrowserRouter><MarketplaceProvider><App /></MarketplaceProvider></BrowserRouter>);
  await screen.findByText("Studio headphones");
  await waitFor(() => expect(screen.queryByText("Finding the good stuff…")).not.toBeInTheDocument());
  fireEvent.click(screen.getByRole("button", { name: /shopping bag/i }));

  expect(screen.getByText(/your bag is taking a breather/i)).toBeInTheDocument();
});

test("saves a catalog product to the wishlist and adds it to the bag", async () => {
  render(<BrowserRouter><MarketplaceProvider><App /></MarketplaceProvider></BrowserRouter>);
  await screen.findByText("Studio headphones");

  fireEvent.click(screen.getByRole("button", { name: "Add to wishlist: Studio headphones" }));
  fireEvent.click(screen.getByRole("button", { name: "Wishlist, 1 item" }));
  expect(within(screen.getByRole("complementary", { name: "Account panel" })).getByText("Studio headphones")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Add to bag" }));
  fireEvent.click(screen.getByRole("button", { name: "Shopping bag, 1 item" }));
  expect(screen.getByRole("button", { name: /remove one studio headphones/i })).toBeInTheDocument();
});

test("switches from sign-in to customer registration", async () => {
  render(<BrowserRouter><MarketplaceProvider><App /></MarketplaceProvider></BrowserRouter>);
  await waitFor(() => expect(screen.queryByText("Finding the good stuff…")).not.toBeInTheDocument());
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  fireEvent.click(screen.getByRole("button", { name: /create an account/i }));

  expect(screen.getByLabelText("Your name")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /create your account/i })).toBeInTheDocument();
});
