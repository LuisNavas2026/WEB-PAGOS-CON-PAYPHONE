require('dotenv').config();
const express = require('express');
const axios = require('axios');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware para servir archivos estáticos (nuestra página frontend)
app.use(express.static(path.join(__dirname, 'public')));
// Middleware para parsear JSON
app.use(express.json());

// Endpoint para entregar configuración inicial al frontend
app.get('/api/config', (req, res) => {
    res.json({
        token: process.env.PAYPHONE_TOKEN,
        // Generamos un ID de transacción único para cada carga de página
        clientTransactionId: `TX-${Date.now()}`
    });
});

// Endpoint principal para manejar la URL de respuesta de Payphone
app.get('/confirm', async (req, res) => {
    // Payphone envía 'id' y 'clientTransactionId' por GET a la URL de respuesta
    const id = req.query.id;
    const clientTxId = req.query.clientTransactionId;

    if (!id || !clientTxId) {
        return res.status(400).send('<h1>Error</h1><p>Faltan parámetros de confirmación en la URL.</p>');
    }

    try {
        // Hacemos el POST al API Confirm de Payphone
        const response = await axios.post(
            'https://paymentbox.payphonetodoesposible.com/api/confirm',
            {
                id: parseInt(id),
                clientTxId: clientTxId
            },
            {
                headers: {
                    'Authorization': `Bearer ${process.env.PAYPHONE_TOKEN}`,
                    'Content-Type': 'application/json'
                }
            }
        );

        const data = response.data;
        
        // Renderizamos una vista sencilla con el resultado
        const isApproved = data.transactionStatus === 'Approved';
        const color = isApproved ? '#28a745' : '#dc3545';
        
        res.send(`
            <!DOCTYPE html>
            <html lang="es">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>Resultado del Pago</title>
                <link rel="stylesheet" href="/styles.css">
            </head>
            <body style="display:flex; justify-content:center; align-items:center; height:100vh; background-color:#f4f7f6;">
                <div class="result-card" style="background:white; padding:30px; border-radius:10px; box-shadow:0 4px 15px rgba(0,0,0,0.1); max-width:500px; width:100%;">
                    <h1 style="color: ${color}; text-align:center;">
                        ${isApproved ? '✅ Pago Aprobado' : '❌ Pago Rechazado o Cancelado'}
                    </h1>
                    <p style="text-align:center; color:#555;">ID de Transacción: ${data.transactionId}</p>
                    <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;">
                    
                    <h3 style="margin-bottom:10px;">Detalles de la Transacción:</h3>
                    <ul style="list-style:none; padding:0; line-height:1.8;">
                        <li><strong>Estado:</strong> ${data.transactionStatus}</li>
                        <li><strong>Monto pagado:</strong> $${(data.amount / 100).toFixed(2)} USD</li>
                        <li><strong>Tarjeta:</strong> ${data.cardBrand} (xxxx-xxxx-xxxx-${data.lastDigits})</li>
                        <li><strong>Autorización:</strong> ${data.authorizationCode || 'N/A'}</li>
                        <li><strong>Fecha:</strong> ${new Date(data.date).toLocaleString()}</li>
                    </ul>
                    
                    <div style="margin-top:20px;">
                        <details>
                            <summary style="cursor:pointer; color:#007bff; font-weight:bold;">Ver respuesta cruda (JSON)</summary>
                            <pre style="background:#222; color:#0f0; padding:15px; border-radius:5px; overflow-x:auto; font-size:12px; margin-top:10px;">${JSON.stringify(data, null, 2)}</pre>
                        </details>
                    </div>
                    
                    <div style="text-align:center; margin-top:30px;">
                        <a href="/" style="display:inline-block; padding:10px 20px; background:#f47321; color:white; text-decoration:none; border-radius:5px; font-weight:bold;">Volver al Inicio</a>
                    </div>
                </div>
            </body>
            </html>
        `);

    } catch (error) {
        console.error("Error confirmando transacción:", error.response ? error.response.data : error.message);
        const errorMsg = error.response ? JSON.stringify(error.response.data) : error.message;
        
        res.send(`
            <div style="font-family:sans-serif; text-align:center; padding:50px;">
                <h1 style="color:red;">Error en la Confirmación</h1>
                <p>Ocurrió un error al intentar confirmar la transacción con Payphone.</p>
                <pre style="text-align:left; background:#eee; padding:20px; display:inline-block;">${errorMsg}</pre>
                <br><br>
                <a href="/">Volver a intentar</a>
            </div>
        `);
    }
});

app.listen(PORT, () => {
    console.log(`Servidor ejecutándose en http://localhost:${PORT}`);
});
