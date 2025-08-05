# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository Overview

This is a TypeScript monorepo managed with Nx that contains three utility packages:

- **ifify** (`packages/ifify/`) - Conditional execution and type-guard utilities that help reduce branching logic and improve code readability
- **please** (`packages/please/`) - HTTP client library built as an axios wrapper with Result-pattern integration and OpenAPI TypeScript support
- **result** (`packages/result/`) - Result/Either pattern implementation for handling success/failure states in TypeScript

## Development Commands

### Building and Compilation
- `npm run build` - Build all packages using Rollup (outputs ESM and CJS formats)
- `npm run compile` - Compile TypeScript for all packages
- `nx run <package-name>:build` - Build specific package
- `nx run <package-name>:compile` - Compile specific package

### Code Quality
- `npm run lint` - Lint all packages with ESLint (auto-fixes enabled)
- `npm run lint:fix` - Run linting with fixes for all packages
- `nx run <package-name>:lint` - Lint specific package

### Project Management
- `npm run clean` - Clean all build artifacts and node_modules
- `nx graph` - View dependency graph
- `nx show` - Show workspace information
- `nx affected` - Run commands only on affected projects

### Testing
Individual packages may have their own test configurations. Check each package's `project.json` for available test targets.

## Architecture

### Monorepo Structure
- Uses Nx workspace with independent package versioning
- Each package in `packages/` has its own `package.json`, `project.json`, and `tsconfig.json`
- Shared TypeScript configuration in `tsconfig.base.json`
- Rollup bundling configured via Nx with ESM/CJS dual output

### Package Dependencies
- **result** package is foundational - provides Either/Result patterns
- **please** package depends on result for HTTP response handling
- **ifify** package is standalone utility library
- All packages export both default and functional programming (fp) variants

### Build System
- Nx manages the build pipeline with caching and dependency tracking
- Each package compiles to `dist/` directory
- Main entry point is `src/index.ts` for each package
- TypeScript compilation uses ES2015 target with Node module resolution

### Release Process
- Uses conventional commits and independent versioning
- Release tags follow `{projectName}/{version}` pattern
- Pre-version command runs build for all packages

## Package Specific Notes

### ifify
- Provides curried versions in `/fp` submodule
- Functions like `throwIfIsNil`, `execIfExists` for conditional execution
- Type-guard functions that help with null checking and type narrowing

### please
- HTTP client with Result pattern integration
- Designed to work with OpenAPI TypeScript generated types
- Axios-based implementation with typed request/response handling

### result
- Implements Result<Error, Ok> and Either<Left, Right> patterns
- Provides utilities for success/failure handling without exceptions
- Foundation for other packages' error handling strategies