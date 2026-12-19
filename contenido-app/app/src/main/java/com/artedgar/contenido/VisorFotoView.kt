package com.artedgar.contenido

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.view.GestureDetector
import android.view.MotionEvent
import android.view.ScaleGestureDetector
import android.view.View

class VisorFotoView(context: Context) : View(context) {
    interface Listener {
        fun onSwipeLeft()
        fun onSwipeRight()
        fun onTap()
    }

    var listener: Listener? = null
    private var bitmap: Bitmap? = null
    private var escala = 1f
    private var desplazamientoX = 0f
    private var desplazamientoY = 0f
    private val pintura = Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG)

    private val detectorEscala = ScaleGestureDetector(context, object : ScaleGestureDetector.SimpleOnScaleGestureListener() {
        override fun onScale(detector: ScaleGestureDetector): Boolean {
            val nueva = (escala * detector.scaleFactor).coerceIn(1f, 4f)
            val factor = nueva / escala
            val cx = width / 2f
            val cy = height / 2f
            desplazamientoX = (desplazamientoX + (cx - detector.focusX)) * factor + (detector.focusX - cx)
            desplazamientoY = (desplazamientoY + (cy - detector.focusY)) * factor + (detector.focusY - cy)
            escala = nueva
            limitar()
            invalidate()
            return true
        }
    })

    private val detectorGestos = GestureDetector(context, object : GestureDetector.SimpleOnGestureListener() {
        override fun onDown(e: MotionEvent): Boolean = true

        override fun onSingleTapConfirmed(e: MotionEvent): Boolean {
            listener?.onTap()
            return true
        }

        override fun onDoubleTap(e: MotionEvent): Boolean {
            if (escala > 1.05f) {
                escala = 1f
                desplazamientoX = 0f
                desplazamientoY = 0f
            } else {
                escala = 2.5f
            }
            limitar()
            invalidate()
            return true
        }

        override fun onScroll(e1: MotionEvent?, e2: MotionEvent, distanceX: Float, distanceY: Float): Boolean {
            if (escala > 1.02f) {
                desplazamientoX -= distanceX
                desplazamientoY -= distanceY
                limitar()
                invalidate()
                return true
            }
            return false
        }

        override fun onFling(e1: MotionEvent?, e2: MotionEvent, velocityX: Float, velocityY: Float): Boolean {
            if (escala <= 1.05f && kotlin.math.abs(velocityX) > kotlin.math.abs(velocityY) && kotlin.math.abs(velocityX) > 450f) {
                if (velocityX < 0) listener?.onSwipeLeft() else listener?.onSwipeRight()
                return true
            }
            return false
        }
    })

    override fun onTouchEvent(event: MotionEvent): Boolean {
        detectorEscala.onTouchEvent(event)
        detectorGestos.onTouchEvent(event)
        return true
    }

    fun setBitmap(bmp: Bitmap?) {
        bitmap = bmp
        escala = 1f
        desplazamientoX = 0f
        desplazamientoY = 0f
        invalidate()
    }

    private fun limitar() {
        val b = bitmap ?: return
        val ancho = width.toFloat()
        val alto = height.toFloat()
        if (ancho <= 0f || alto <= 0f) return
        val base = minOf(ancho / b.width, alto / b.height)
        val w = b.width * base * maxOf(1f, escala)
        val h = b.height * base * maxOf(1f, escala)
        val maxX = maxOf(0f, (w - ancho) / 2f)
        val maxY = maxOf(0f, (h - alto) / 2f)
        desplazamientoX = desplazamientoX.coerceIn(-maxX, maxX)
        desplazamientoY = desplazamientoY.coerceIn(-maxY, maxY)
    }

    override fun onDraw(canvas: Canvas) {
        canvas.drawColor(Color.BLACK)
        val b = bitmap ?: return
        val base = minOf(width.toFloat() / b.width, height.toFloat() / b.height)
        val s = base * maxOf(1f, escala)
        canvas.save()
        canvas.translate(width / 2f + desplazamientoX, height / 2f + desplazamientoY)
        canvas.scale(s, s)
        canvas.drawBitmap(b, -b.width / 2f, -b.height / 2f, pintura)
        canvas.restore()
    }
}
