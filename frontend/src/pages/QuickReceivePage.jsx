import React, { useState } from 'react';

import QuickEncodeForm from '../components/quick-receive/QuickEncodeForm.jsx';
import QuickCategoryForm from '../components/quick-receive/QuickCategoryForm.jsx';
import QuickReceiveHistory from '../components/quick-receive/QuickReceiveHistory.jsx';

export default function QuickReceivePage({ 
  activeTab = 'quick-receive-form', 
  categories = [], 
  items = [], 
  handleApiCall, 
  refreshData 
}) {
  const [refreshKey, setRefreshKey] = useState(0);

  const handleSuccess = () => {
    setRefreshKey((k) => k + 1);
    if (typeof refreshData === 'function') refreshData();
  };

  return (
    <div className="space-y-6 p-4">
      {/* Prominent Page Header */}
      <div>
        <h2 className="text-xl font-bold tracking-tight">
          {activeTab === 'quick-receive-categories'
            ? 'Category Management'
            : activeTab === 'quick-receive-history'
            ? 'Item Records'
            : 'Inbound Items'}
        </h2>
      </div>

      {/* 1. Category Form & List */}
      {activeTab === 'quick-receive-categories' && (
        <div className="flex flex-col gap-6">
          <QuickCategoryForm 
            categories={categories} 
            handleApiCall={handleApiCall} 
            onSuccess={handleSuccess}
          />
        </div>
      )}

      {/* 2. Quick Encode & Receive Form */}
      {(activeTab === 'quick-receive-form' || activeTab === 'quick-receive') && (
        <div className="flex flex-col gap-6">
          <QuickEncodeForm 
            categories={categories} 
            items={items} 
            handleApiCall={handleApiCall} 
            onSuccess={handleSuccess}
          />
        </div>
      )}

      {/* 3. Received Stock History Logs */}
      {activeTab === 'quick-receive-history' && (
        <div className="flex flex-col gap-6">
          <QuickReceiveHistory refreshKey={refreshKey} />
        </div>
      )}
    </div>
  );
}