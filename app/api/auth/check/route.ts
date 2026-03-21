import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'

export async function GET() {
  const cookieStore = await cookies()
  const token = cookieStore.get('sinkemlab-auth')

  if (!token?.value) {
    return NextResponse.json({ authenticated: false }, { status: 401 })
  }

  try {
    const decoded = Buffer.from(token.value, 'base64').toString()
    const [prefix, , pwd] = decoded.split(':')
    const appPassword = process.env.APP_PASSWORD || 'sinkem2026'

    if (prefix === 'sinkemlab' && pwd === appPassword) {
      return NextResponse.json({ authenticated: true })
    }
  } catch {
    // Invalid token
  }

  return NextResponse.json({ authenticated: false }, { status: 401 })
}
