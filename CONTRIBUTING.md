# Contributing to BTC-Backed Stablecoin System (BTCD)

Thank you for your interest in contributing to the BTC-Backed Stablecoin System! This document provides guidelines and instructions for contributing.

## 📋 Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Setup](#development-setup)
- [How to Contribute](#how-to-contribute)
- [Pull Request Process](#pull-request-process)
- [Coding Standards](#coding-standards)
- [Testing Guidelines](#testing-guidelines)
- [Security](#security)

## Code of Conduct

By participating in this project, you agree to maintain a respectful and inclusive environment. Please:

- Be respectful and constructive in discussions
- Welcome newcomers and help them get started
- Focus on what is best for the community
- Show empathy towards other community members

## Getting Started

1. **Fork the repository** on GitHub
2. **Clone your fork** locally:
   ```bash
   git clone https://github.com/YOUR_USERNAME/btc-stablecoin-vault.git
   cd btc-stablecoin-vault
   ```
3. **Add upstream remote**:
   ```bash
   git remote add upstream https://github.com/phessophissy/btc-stablecoin-vault.git
   ```

## Development Setup

### Prerequisites

- Node.js 18+
- npm or yarn
- [Clarinet](https://github.com/hirosystems/clarinet) for Clarity contract development
- Stacks wallet with STX for testing

### Installation

```bash
# Install relayer dependencies
cd relayer && npm install && cd ..

# Install script dependencies
cd scripts && npm install && cd ..

# Install test dependencies
cd tests && npm install && cd ..

# Install frontend dependencies
cd frontend && npm install && cd ..
```

### Running Locally

```bash
# Check contracts
clarinet check

# Run contract tests
clarinet test

# Start the relayer (development mode)
cd relayer && npm run dev

# Start the frontend
cd frontend && npm run dev
```

## How to Contribute

### Reporting Bugs

1. Check if the bug has already been reported in [Issues](https://github.com/phessophissy/btc-stablecoin-vault/issues)
2. If not, create a new issue with:
   - A clear, descriptive title
   - Steps to reproduce the bug
   - Expected vs actual behavior
   - Environment details (OS, Node version, etc.)
   - Relevant logs or screenshots

### Suggesting Features

1. Check existing issues for similar suggestions
2. Create a new issue with the `enhancement` label
3. Describe the feature and its use case
4. Explain why it would benefit the project

### Contributing Code

1. **Find an issue** to work on or create one
2. **Comment** on the issue to claim it
3. **Create a branch** from `main`:
   ```bash
   git checkout -b feature/your-feature-name
   # or
   git checkout -b fix/your-bug-fix
   ```
4. **Make your changes** following the coding standards
5. **Test your changes** thoroughly
6. **Commit** with clear, descriptive messages
7. **Push** to your fork and create a Pull Request

## Pull Request Process

1. **Update documentation** if needed
2. **Ensure all tests pass**
3. **Fill out the PR template** completely
4. **Link related issues** using keywords (e.g., "Closes #123")
5. **Request review** from maintainers
6. **Address feedback** promptly

### PR Checklist

- [ ] Code follows project style guidelines
- [ ] Tests added/updated for changes
- [ ] Documentation updated if needed
- [ ] Commit messages are clear and descriptive
- [ ] No merge conflicts with `main`

## Coding Standards

### Clarity Contracts

- Use descriptive function and variable names
- Add comments for complex logic
- Follow [Clarity best practices](https://docs.stacks.co/docs/clarity/security)
- Use proper error codes with meaningful constants

### TypeScript/JavaScript

- Use TypeScript for type safety
- Follow ESLint configuration
- Use meaningful variable and function names
- Add JSDoc comments for public APIs

### Git Commits

- Use conventional commit format:
  ```
  type(scope): description
  
  [optional body]
  ```
- Types: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`
- Keep commits focused and atomic

## Testing Guidelines

### Smart Contracts

```bash
# Run Clarinet tests
clarinet test

# Check contract syntax
clarinet check
```

### TypeScript Code

```bash
# Run tests
cd relayer && npm test
cd tests && npm test
```

### Manual Testing

1. Use `clarinet console` for interactive testing
2. Test on testnet before mainnet
3. Verify all edge cases

## Security

### Reporting Security Issues

**DO NOT** create public issues for security vulnerabilities.

Instead, please email security concerns to the maintainers directly or use GitHub's private vulnerability reporting feature.

### Security Best Practices

- Never commit private keys or secrets
- Use environment variables for sensitive data
- Review smart contracts for common vulnerabilities
- Test with small amounts first

## Questions?

If you have questions, feel free to:

- Open a [Discussion](https://github.com/phessophissy/btc-stablecoin-vault/discussions)
- Ask in the issue comments
- Reach out to maintainers

Thank you for contributing! 🎉
