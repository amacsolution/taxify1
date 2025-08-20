import config from '../config';
import {Response, Request, NextFunction} from 'express';
import jwt, { Jwt, JwtPayload } from 'jsonwebtoken';



export default function authenticateToken(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];

  const token = authHeader && authHeader.split(' ')[1];

  if(!token){
    res.status(401).json({
      error: "Authorization token is missing"
    })
    return;
  }

  jwt.verify(token, config.JWT_SECRET, (err, user) => {
    if(err){
      res.status(403).json({
        error: 'Invalid token'
      })
      return;
    }

  if (typeof user === 'object' && user !== null) {
    (req as any).user = user as JwtPayload;
    next();
  } else {
    res.status(403).json({
      error: 'Invalid token payload'
    });
  }
  })
}