import Head from 'next/head'

export default function Home() {
  return (
    <>
      <Head>
        <title>BTC Stablecoin Vault</title>
        <meta name="description" content="Decentralized BTC-backed stablecoin vault on Stacks" />
      </Head>
      <main className="min-h-screen p-8">
        <h1 className="text-4xl font-bold text-center text-bitcoin">
          BTC Stablecoin Vault
        </h1>
      </main>
    </>
  )
}
