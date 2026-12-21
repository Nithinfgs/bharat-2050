import AppKit
for size in [16,32,128,256,512] {
    for scale in [1,2] {
        let n=size*scale
        let bmp=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:n,pixelsHigh:n,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
        NSGraphicsContext.saveGraphicsState()
        let context=NSGraphicsContext(bitmapImageRep:bmp)!
        NSGraphicsContext.current=context
        context.cgContext.scaleBy(x:CGFloat(n)/1024,y:CGFloat(n)/1024)
        let boundary=NSBezierPath(roundedRect:NSRect(x:92,y:92,width:840,height:840),xRadius:196,yRadius:196)
        NSColor(srgbRed:9/255,green:15/255,blue:29/255,alpha:1).setFill()
        boundary.fill()
        NSColor(srgbRed:37/255,green:53/255,blue:75/255,alpha:1).setStroke()
        boundary.lineWidth=10
        boundary.stroke()
        func mark(_ vertices:[(Int,Int)],_ color:(CGFloat,CGFloat,CGFloat)){
            let path=NSBezierPath()
            for (i,v) in vertices.enumerated(){
                let pt=NSPoint(x:512+18*(v.0-18),y:512+18*(19-v.1))
                if i==0 {path.move(to:pt)} else {path.line(to:pt)}
            }
            path.close()
            NSColor(srgbRed:color.0,green:color.1,blue:color.2,alpha:1).setFill()
            path.fill()
        }
        mark([(2,12),(10,7),(10,26),(17,30),(17,36),(2,27)],(70/255,144/255,201/255))
        mark([(13,5),(18,2),(23,5),(23,23),(18,26),(13,23)],(237/255,244/255,1))
        mark([(26,7),(34,12),(34,27),(19,36),(19,30),(26,26)],(89/255,185/255,1))
        NSGraphicsContext.restoreGraphicsState()
        let file="City.iconset/icon_\(size)x\(size)"+(scale==2 ? "@2x" : "")+".png"
        try bmp.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:file))
    }
}
