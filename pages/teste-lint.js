import { useState } from 'react'

export default function TesteLint() {
  if (true) {
    const [valor] = useState(0)
    console.log(valor)
  }

  return (
      <div>
        <a href="/">Voltar para inicio</a>
      </div>
  )
}
