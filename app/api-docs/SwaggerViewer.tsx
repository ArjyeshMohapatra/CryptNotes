"use client";

import SwaggerUI from "swagger-ui-react";
import "swagger-ui-react/swagger-ui.css";

export function SwaggerViewer() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <SwaggerUI url="/api/docs/json" />
    </div>
  );
}
